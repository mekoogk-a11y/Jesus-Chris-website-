import {
  BANK_OF_KHARTOUM_ACCOUNT,
  BANK_OF_KHARTOUM_AR,
  BANK_OF_KHARTOUM_EN,
  buildPromoTimeline,
  computeActiveSceneAtTime,
  type PromoScene,
  type PromoSceneTiming,
} from './promoScript.ts';

export interface RenderPromoVideoOptions {
  canvas: HTMLCanvasElement;
  isArabic: boolean;
  darkTheme: boolean;
  audioBuffer?: AudioBuffer | null;
  durationSec?: number;
  heroImage?: HTMLImageElement | null;
  onProgress?: (pct: number, sceneTitle: string) => void;
  signal?: AbortSignal;
}

export interface RenderedPromoResult {
  blob: Blob;
  mimeType: string;
  durationSec: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function drawPromoFrame(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  elapsedSec: number;
  totalDurationSec: number;
  timeline: PromoSceneTiming[];
  isArabic: boolean;
  darkTheme: boolean;
  heroImage?: HTMLImageElement | null;
}): PromoScene {
  const { ctx, width, height, elapsedSec, totalDurationSec, timeline, isArabic, darkTheme, heroImage } =
    params;

  const { index, timing, localProgress } = computeActiveSceneAtTime(elapsedSec, timeline);
  const scene = timing.scene;
  const dir = isArabic ? 'rtl' : 'ltr';
  const fontBody = isArabic
    ? '"IBM Plex Sans Arabic", system-ui, sans-serif'
    : '"Plus Jakarta Sans", system-ui, sans-serif';
  const fontDisplay = isArabic
    ? '"Amiri", "IBM Plex Sans Arabic", Georgia, serif'
    : '"Cormorant Garamond", Georgia, serif';

  const bgPrimary = darkTheme ? '#0A1322' : '#FBFBF8';
  const bgCard = darkTheme ? '#111E33' : '#FFFFFF';
  const navy = '#0F294A';
  const gold = darkTheme ? '#E7C86B' : '#B8860B';
  const goldBright = '#C9A227';
  const ink = darkTheme ? '#F1F4FA' : '#0F1B2E';
  const muted = darkTheme ? '#B6C4DA' : '#475569';
  const borderCol = darkTheme ? 'rgba(201, 162, 39, 0.35)' : 'rgba(15, 41, 74, 0.16)';

  // 1. Background + Subtle Lattice Grid
  ctx.save();
  ctx.fillStyle = bgPrimary;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = darkTheme ? 'rgba(201, 162, 39, 0.12)' : 'rgba(15, 41, 74, 0.08)';
  for (let gx = 28; gx < width; gx += 36) {
    for (let gy = 28; gy < height; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top Royal Navy Announcement Bar
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = goldBright;
  ctx.fillRect(0, 62, width, 2);

  ctx.direction = dir;
  ctx.textBaseline = 'middle';
  ctx.font = `700 24px ${fontBody}`;
  ctx.fillStyle = '#FBFBF8';
  const topTitle = isArabic ? 'موقع المسيح عليه السلام' : 'موقع المسيح عليه السلام — Al-Masih (AS)';
  if (isArabic) {
    ctx.textAlign = 'right';
    ctx.fillText(topTitle, width - 56, 33);
    ctx.textAlign = 'left';
    ctx.font = `600 18px ${fontBody}`;
    ctx.fillStyle = '#E7C86B';
    ctx.fillText('تعرّف على المسيح · منصة معرفية موثقة', 56, 33);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(topTitle, 56, 33);
    ctx.textAlign = 'right';
    ctx.font = `600 17px ${fontBody}`;
    ctx.fillStyle = '#E7C86B';
    ctx.fillText('Know the Messiah · Grounded Knowledge Platform', width - 56, 33);
  }

  // Smooth Scene Entrance Ease (keep frame 0 immediately visible)
  const isFirstScene = index === 0;
  const fadeAlpha = isFirstScene ? 1 : Math.min(1, 0.25 + localProgress * 4.5);
  const slideOffset = isFirstScene ? 0 : (1 - Math.min(1, localProgress * 3.5)) * 14;
  ctx.globalAlpha = fadeAlpha;

  // Main Card Container
  const padX = 56;
  const topY = 96;
  const cardW = width - padX * 2;
  const cardH = height - 186;

  drawRoundedRect(ctx, padX, topY + slideOffset, cardW, cardH, 22);
  ctx.fillStyle = bgCard;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  // Content layout inside main card
  const innerPad = 42;
  const visualBoxW = 430;
  const textColW = cardW - innerPad * 3 - visualBoxW;
  const visualX = isArabic ? padX + innerPad : width - padX - innerPad - visualBoxW;
  const textEdgeX = isArabic ? width - padX - innerPad : padX + innerPad;

  // Text Column
  ctx.textAlign = isArabic ? 'right' : 'left';
  ctx.fillStyle = gold;
  ctx.font = `600 17px ${fontBody}`;
  const badgeText = isArabic ? scene.badgeAr : scene.badgeEn;
  ctx.fillText(`${scene.indexLabel} · ${badgeText}`, textEdgeX, topY + 46 + slideOffset);

  ctx.fillStyle = darkTheme ? '#F1F4FA' : navy;
  ctx.font = `700 40px ${fontDisplay}`;
  const titleLines = wrapTextLines(ctx, isArabic ? scene.titleAr : scene.titleEn, textColW, 2);
  let cursorY = topY + 96 + slideOffset;
  for (const line of titleLines) {
    ctx.fillText(line, textEdgeX, cursorY);
    cursorY += 48;
  }

  ctx.fillStyle = muted;
  ctx.font = `400 20px ${fontBody}`;
  const subLines = wrapTextLines(ctx, isArabic ? scene.subtitleAr : scene.subtitleEn, textColW, 3);
  cursorY += 12;
  for (const line of subLines) {
    ctx.fillText(line, textEdgeX, cursorY);
    cursorY += 31;
  }

  // Key Highlight Rows
  const highlights = isArabic ? scene.highlightsAr : scene.highlightsEn;
  cursorY += 20;
  for (let i = 0; i < highlights.length; i++) {
    const itemReveal = Math.max(0, Math.min(1, localProgress * 3.2 - i * 0.25));
    ctx.save();
    ctx.globalAlpha = fadeAlpha * (0.35 + 0.65 * itemReveal);
    const rowY = cursorY + i * 54;
    const rowX = isArabic ? textEdgeX - textColW : textEdgeX;
    drawRoundedRect(ctx, rowX, rowY - 18, textColW, 44, 10);
    ctx.fillStyle = darkTheme ? '#172742' : '#FAF8F3';
    ctx.fill();
    ctx.strokeStyle = darkTheme ? 'rgba(231, 200, 107, 0.22)' : 'rgba(184, 134, 11, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = `600 16px ${fontBody}`;
    ctx.textAlign = isArabic ? 'right' : 'left';
    const itemLines = wrapTextLines(ctx, highlights[i], textColW - 32, 1);
    ctx.fillText(itemLines[0] || highlights[i], isArabic ? textEdgeX - 16 : textEdgeX + 16, rowY + 5);
    ctx.restore();
  }

  // Right/Left Visual Spotlight Column per Scene
  const vy = topY + 34 + slideOffset;
  const vh = cardH - 68;
  drawRoundedRect(ctx, visualX, vy, visualBoxW, vh, 18);
  ctx.save();
  ctx.clip();

  if (scene.id === 'identity') {
    if (heroImage && heroImage.complete && heroImage.naturalWidth > 0) {
      const scale = Math.max(visualBoxW / heroImage.naturalWidth, vh / heroImage.naturalHeight);
      const dw = heroImage.naturalWidth * scale;
      const dh = heroImage.naturalHeight * scale;
      const zoom = 1 + localProgress * 0.05;
      ctx.drawImage(
        heroImage,
        visualX + (visualBoxW - dw * zoom) / 2,
        vy + (vh - dh * zoom) / 2,
        dw * zoom,
        dh * zoom
      );
      const grad = ctx.createLinearGradient(0, vy + vh * 0.55, 0, vy + vh);
      grad.addColorStop(0, 'rgba(15, 41, 74, 0)');
      grad.addColorStop(1, 'rgba(10, 19, 34, 0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(visualX, vy, visualBoxW, vh);
    } else {
      ctx.fillStyle = navy;
      ctx.fillRect(visualX, vy, visualBoxW, vh);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E7C86B';
    ctx.font = `700 22px ${fontDisplay}`;
    ctx.fillText(
      isArabic ? 'موقع المسيح عليه السلام' : 'Al-Masih (AS) Website',
      visualX + visualBoxW / 2,
      vy + vh - 46
    );
    ctx.fillStyle = '#F1F4FA';
    ctx.font = `500 14px ${fontBody}`;
    ctx.fillText(
      isArabic ? 'منهجية علمية غير تصويرية · 7 لغات' : 'Non-Figurative Scholarly Archive · 7 Languages',
      visualX + visualBoxW / 2,
      vy + vh - 22
    );
  } else if (scene.id === 'modules') {
    ctx.fillStyle = darkTheme ? '#0D192B' : '#F4F6FA';
    ctx.fillRect(visualX, vy, visualBoxW, vh);
    const chapterLabels = isArabic
      ? [
          '01 البشارة والميلاد',
          '02 مريم عليها السلام',
          '03 الكلام في المهد',
          '04 معجزات عيسى',
          '05 الدعوة لبني إسرائيل',
          '06 دعوة التوحيد',
          '07 الحواريون',
          '08 الصلب والرفع',
          '09 بولس الطرسوسي',
          '10 المذاهب والمجامع',
          '11 نزول آخر الزمان',
          '12 المكتبة البحثية',
        ]
      : [
          '01 Annunciation',
          '02 Maryam (AS)',
          '03 Cradle Speech',
          '04 Miracles',
          '05 Children of Israel',
          '06 Pure Tawhid',
          '07 Disciples',
          '08 Ascension',
          '09 Paul of Tarsus',
          '10 Sects & Councils',
          '11 End Times Return',
          '12 Research Library',
        ];
    const activeChip = Math.floor(localProgress * chapterLabels.length) % chapterLabels.length;
    const cols = 2;
    const gap = 10;
    const boxW = (visualBoxW - 36 - gap) / cols;
    const boxH = 56;
    for (let c = 0; c < chapterLabels.length; c++) {
      const col = c % cols;
      const row = Math.floor(c / cols);
      const bx = visualX + 18 + col * (boxW + gap);
      const by = vy + 24 + row * (boxH + gap);
      const isLit = c <= activeChip;
      drawRoundedRect(ctx, bx, by, boxW, boxH, 10);
      ctx.fillStyle = isLit ? navy : darkTheme ? '#15243D' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = isLit ? goldBright : borderCol;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = isLit ? '#E7C86B' : ink;
      ctx.font = `600 13px ${fontBody}`;
      ctx.fillText(chapterLabels[c], bx + boxW / 2, by + boxH / 2 + 1);
    }
  } else if (scene.id === 'ai-chat') {
    ctx.fillStyle = navy;
    ctx.fillRect(visualX, vy, visualBoxW, vh);
    ctx.textAlign = isArabic ? 'right' : 'left';
    const cx = isArabic ? visualX + visualBoxW - 24 : visualX + 24;
    ctx.fillStyle = '#E7C86B';
    ctx.font = `700 18px ${fontBody}`;
    ctx.fillText(
      isArabic ? 'المحادثة المعرفية · البحث الحي' : 'Scholarly AI · Live Grounding',
      cx,
      vy + 44
    );

    // Simulated streaming card
    drawRoundedRect(ctx, visualX + 20, vy + 76, visualBoxW - 40, 82, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `600 15px ${fontBody}`;
    ctx.fillText(
      isArabic ? 'س: ما دلالة كلام عيسى عليه السلام في المهد؟' : 'Q: Significance of Isa speaking in the cradle?',
      cx,
      vy + 112
    );

    drawRoundedRect(ctx, visualX + 20, vy + 174, visualBoxW - 40, 175, 12);
    ctx.fillStyle = '#FAF8F3';
    ctx.fill();
    ctx.fillStyle = navy;
    ctx.font = `700 14px ${fontBody}`;
    ctx.fillText(
      isArabic ? '1. النص القرآني: سورة مريم (30-33)' : '1. Quranic Revelation: Surah Maryam (19:30-33)',
      cx,
      vy + 206
    );
    ctx.fillStyle = '#334155';
    ctx.font = `500 14px ${fontBody}`;
    ctx.fillText(
      isArabic ? '«قَالَ إِنِّي عَبْدُ اللَّهِ آتَانِيَ الْكِتَابَ وَجَعَلَنِي نَبِيًّا»' : '"Indeed, I am the servant of Allah..."',
      cx,
      vy + 240
    );
    ctx.fillStyle = '#B8860B';
    ctx.font = `600 13px ${fontBody}`;
    ctx.fillText(
      isArabic ? '✓ موثق بالمصدر · بث فوري · إدخال وقراءة صوتية' : '✓ Grounded Citations · Streaming · Voice STT/TTS',
      cx,
      vy + 292
    );
  } else {
    // Contribute / Bank of Khartoum Scene
    ctx.fillStyle = navy;
    ctx.fillRect(visualX, vy, visualBoxW, vh);
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, visualX + 18, vy + 18, visualBoxW - 36, vh - 36, 14);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E7C86B';
    ctx.font = `700 20px ${fontBody}`;
    ctx.fillText(
      isArabic ? 'التحويل المصرفي المباشر' : 'Direct Bank Transfer',
      visualX + visualBoxW / 2,
      vy + 68
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 30px ${fontBody}`;
    ctx.fillText(BANK_OF_KHARTOUM_AR, visualX + visualBoxW / 2, vy + 122);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `500 16px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(BANK_OF_KHARTOUM_EN, visualX + visualBoxW / 2, vy + 154);

    // Highlighted Account Box
    drawRoundedRect(ctx, visualX + 44, vy + 190, visualBoxW - 88, 96, 14);
    ctx.fillStyle = '#0A1322';
    ctx.fill();
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 14px ${fontBody}`;
    ctx.fillText(isArabic ? 'رقم الحساب المعتمد' : 'Verified Account Number', visualX + visualBoxW / 2, vy + 216);

    ctx.fillStyle = '#E7C86B';
    ctx.font = `700 44px "IBM Plex Mono", monospace`;
    ctx.fillText(BANK_OF_KHARTOUM_ACCOUNT, visualX + visualBoxW / 2, vy + 258);

    ctx.fillStyle = '#F1F4FA';
    ctx.font = `600 15px ${fontBody}`;
    ctx.fillText(
      isArabic ? 'مساهمتك تبقي العلم متاحاً مجاناً للجميع' : 'Keep verified knowledge freely accessible',
      visualX + visualBoxW / 2,
      vy + 336
    );
  }

  ctx.restore();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, visualX, vy, visualBoxW, vh, 18);
  ctx.stroke();

  ctx.restore(); // restore alpha

  // Bottom Progress & Scene Stepper Strip
  const footerY = height - 66;
  const barW = width - padX * 2;
  drawRoundedRect(ctx, padX, footerY, barW, 8, 4);
  ctx.fillStyle = darkTheme ? '#1E293B' : '#E2E8F0';
  ctx.fill();

  const overallProgress = Math.max(0, Math.min(1, elapsedSec / Math.max(0.1, totalDurationSec)));
  drawRoundedRect(ctx, padX, footerY, Math.max(12, barW * overallProgress), 8, 4);
  ctx.fillStyle = goldBright;
  ctx.fill();

  ctx.direction = dir;
  ctx.font = `600 14px ${fontBody}`;
  ctx.fillStyle = muted;
  ctx.textBaseline = 'middle';
  const stepLabel = isArabic
    ? `المشهد ${index + 1} من ${timeline.length} · ${scene.badgeAr}`
    : `Scene ${index + 1} of ${timeline.length} · ${scene.badgeEn}`;
  if (isArabic) {
    ctx.textAlign = 'right';
    ctx.fillText(stepLabel, width - padX, height - 30);
    ctx.textAlign = 'left';
    ctx.fillText('بنك الخرطوم: 2813955', padX, height - 30);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(stepLabel, padX, height - 30);
    ctx.textAlign = 'right';
    ctx.fillText('Bank of Khartoum: 2813955', width - padX, height - 30);
  }

  return scene;
}

export async function loadImageAsset(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderPromoVideoWebm(
  options: RenderPromoVideoOptions
): Promise<RenderedPromoResult> {
  const { canvas, isArabic, darkTheme, audioBuffer, heroImage, onProgress, signal } = options;
  const width = 1280;
  const height = 720;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const totalDurationSec = audioBuffer
    ? Math.max(8, Math.min(90, audioBuffer.duration + 0.6))
    : Math.max(8, Math.min(40, options.durationSec || 16));

  const timeline = buildPromoTimeline(totalDurationSec);

  const stream = canvas.captureStream(30);
  let audioCtx: AudioContext | null = null;
  let sourceNode: AudioBufferSourceNode | null = null;

  if (audioBuffer) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    const dest = audioCtx.createMediaStreamDestination();
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = audioBuffer;
    sourceNode.connect(dest);
    const tracks = dest.stream.getAudioTracks();
    tracks.forEach((track) => stream.addTrack(track));
  }

  const preferredMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const selectedMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: selectedMime,
    videoBitsPerSecond: 3_200_000,
    audioBitsPerSecond: 128_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<RenderedPromoResult>((resolve, reject) => {
    let rafId = 0;
    let stopped = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((tr) => tr.stop());
      if (sourceNode) {
        try {
          sourceNode.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          if (stopped) return;
          stopped = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          cleanup();
          reject(new Error('Video rendering aborted.'));
        },
        { once: true }
      );
    }

    recorder.onstop = () => {
      cleanup();
      if (stopped) return;
      stopped = true;
      const blob = new Blob(chunks, { type: selectedMime });
      resolve({
        blob,
        mimeType: selectedMime,
        durationSec: totalDurationSec,
      });
    };

    recorder.onerror = () => {
      cleanup();
      if (!stopped) {
        stopped = true;
        reject(new Error('MediaRecorder failed during video capture.'));
      }
    };

    const startTimeMs = performance.now();
    recorder.start(250);
    if (sourceNode && audioCtx) {
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      sourceNode.start(0);
    }

    const tick = () => {
      if (stopped) return;
      const elapsedSec = (performance.now() - startTimeMs) / 1000;
      const scene = drawPromoFrame({
        ctx,
        width,
        height,
        elapsedSec: Math.min(elapsedSec, totalDurationSec),
        totalDurationSec,
        timeline,
        isArabic,
        darkTheme,
        heroImage,
      });

      if (onProgress) {
        const pct = Math.min(100, Math.round((elapsedSec / totalDurationSec) * 100));
        onProgress(pct, isArabic ? scene.badgeAr : scene.badgeEn);
      }

      if (elapsedSec >= totalDurationSec) {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
