import type { Request, Response } from 'express';
import {
  generateSpeechWithGemini,
  transcribeAudioWithGemini,
} from '../src/services/SpeechServerService.ts';

export async function handleSpeechRequest(req: Request, res: Response) {
  const body = req.body as {
    action?: unknown;
    base64Audio?: unknown;
    mimeType?: unknown;
    text?: unknown;
    language?: unknown;
    voiceName?: unknown;
  };

  if (body?.action === 'transcribe') {
    const base64Audio = typeof body.base64Audio === 'string' ? body.base64Audio.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'audio/webm';
    if (!base64Audio || base64Audio.length > 5_500_000) {
      return res.status(400).json({ error: 'Valid base64 audio payload required (max ~4MB).', code: 'INVALID_AUDIO' });
    }
    const result = await transcribeAudioWithGemini({
      base64Audio,
      mimeType,
      languageHint: typeof body.language === 'string' ? body.language : undefined,
    });
    if (!result.ok) {
      return res.status(502).json({ error: result.error || 'Transcription failed.', code: 'STT_FAILED' });
    }
    return res.json({ text: result.text });
  }

  if (body?.action === 'tts') {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (text.length < 1 || text.length > 1500) {
      return res.status(400).json({ error: 'Text must be between 1 and 1500 characters.', code: 'INVALID_TEXT' });
    }
    const result = await generateSpeechWithGemini({
      text,
      language: typeof body.language === 'string' ? body.language : 'ar',
      voiceName: typeof body.voiceName === 'string' ? body.voiceName : 'Kore',
    });
    if (!result.ok) {
      return res.status(502).json({ error: result.error || 'TTS failed.', code: 'TTS_FAILED' });
    }
    return res.json({ audioBase64: result.audioBase64, mimeType: result.mimeType });
  }

  return res.status(400).json({ error: 'Unsupported speech action. Use "transcribe" or "tts".', code: 'INVALID_ACTION' });
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  }
  return handleSpeechRequest(req, res);
}
