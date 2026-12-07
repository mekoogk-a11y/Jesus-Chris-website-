import { execFile } from 'child_process';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { validatePromoScriptText } from '../src/lib/video/promoScript.ts';
import { generatePromoVoiceoverWithGemini } from '../src/services/SpeechServerService.ts';

const execFileAsync = promisify(execFile);

export async function handlePromoVoiceoverRequest(req: Request, res: Response) {
  const body = req.body as {
    script?: unknown;
    dialect?: unknown;
    voiceName?: unknown;
  };

  const rawScript = typeof body?.script === 'string' ? body.script : '';
  const validation = validatePromoScriptText(rawScript);
  if (!validation.valid) {
    return res.status(400).json({
      error: validation.error || 'Promotional script must be between 10 and 1400 characters.',
      code: 'INVALID_SCRIPT',
    });
  }

  const dialect =
    body?.dialect === 'en' || body?.dialect === 'standard' || body?.dialect === 'sudanese'
      ? body.dialect
      : 'sudanese';

  const voiceName =
    body?.voiceName === 'Charon' || body?.voiceName === 'Puck' || body?.voiceName === 'Fenrir'
      ? body.voiceName
      : 'Fenrir';

  const result = await generatePromoVoiceoverWithGemini({
    script: validation.cleaned,
    dialect,
    voiceName,
  });

  if (!result.ok || !result.audioBase64) {
    return res.status(502).json({
      error: result.error || 'Failed to generate promotional voiceover.',
      code: 'PROMO_TTS_FAILED',
    });
  }

  return res.json({
    audioBase64: result.audioBase64,
    mimeType: result.mimeType || 'audio/wav',
    model: result.model || 'gemini-3.8-flash-tts',
  });
}

export async function handlePromoTranscodeRequest(req: Request, res: Response) {
  const rawBuffer = Buffer.isBuffer(req.body) ? req.body : null;
  if (!rawBuffer || rawBuffer.length < 256 || rawBuffer.length > 35 * 1024 * 1024) {
    return res.status(400).json({
      error: 'Valid WebM video payload required (max 35 MB).',
      code: 'INVALID_VIDEO_PAYLOAD',
    });
  }

  const ffmpegBin = '/usr/bin/ffmpeg';
  if (!fs.existsSync(ffmpegBin)) {
    return res.status(503).json({
      error: 'MP4 transcoding binary is unavailable in this environment.',
      code: 'TRANSCODE_UNAVAILABLE',
    });
  }

  const jobId = crypto.randomUUID();
  const inPath = path.join(os.tmpdir(), `almasih-in-${jobId}.webm`);
  const outPath = path.join(os.tmpdir(), `almasih-out-${jobId}.mp4`);

  try {
    await fs.promises.writeFile(inPath, rawBuffer);
    await execFileAsync(
      ffmpegBin,
      [
        '-y',
        '-i',
        inPath,
        '-r',
        '24',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        outPath,
      ],
      { timeout: 90_000 }
    );

    const mp4Buffer = await fs.promises.readFile(outPath);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="al-masih-promo.mp4"');
    res.setHeader('Content-Length', String(mp4Buffer.length));
    return res.send(mp4Buffer);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Transcode failed';
    return res.status(500).json({
      error: `Unable to transcode video to MP4: ${msg}`,
      code: 'TRANSCODE_FAILED',
    });
  } finally {
    await fs.promises.unlink(inPath).catch(() => {});
    await fs.promises.unlink(outPath).catch(() => {});
  }
}
