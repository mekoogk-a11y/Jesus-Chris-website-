import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  HeartHandshake,
  Landmark,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/knowledge.ts';
import {
  BANK_OF_KHARTOUM_ACCOUNT,
  PROMO_VIDEO_SCENES,
  buildPromoTimeline,
  getDefaultDialectForLanguage,
  getDefaultPromoScript,
  type PromoDialectOption,
  type PromoVoiceOption,
} from '../lib/video/promoScript.ts';
import {
  drawPromoFrame,
  loadImageAsset,
  renderPromoVideoWebm,
} from '../lib/video/canvasRenderer.ts';

interface PromoVideoViewProps {
  lang: SupportedLanguage;
  theme: 'light' | 'dark';
  onNavigateSupport: () => void;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function PromoVideoView({ lang, theme, onNavigateSupport }: PromoVideoViewProps) {
  const isAr = lang === 'ar' || lang === 'ur';
  const [dialect, setDialect] = useState<PromoDialectOption>(() => getDefaultDialectForLanguage(lang));
  const [voiceName, setVoiceName] = useState<PromoVoiceOption>('Fenrir');
  const [scriptText, setScriptText] = useState<string>(() =>
    getDefaultPromoScript(getDefaultDialectForLanguage(lang))
  );

  // Generated voiceover state
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioModel, setAudioModel] = useState<string | null>(null);

  // Custom video rendering state
  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [renderSceneLabel, setRenderSceneLabel] = useState('');
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [customVideoExt, setCustomVideoExt] = useState<'mp4' | 'webm'>('mp4');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Official pre-built showcase availability
  const [officialAvailable, setOfficialAvailable] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Draw clean preview frame on mount or theme/language change
  useEffect(() => {
    let cancelled = false;
    void loadImageAsset('/src/assets/images/hero_islamic_library_1796624028466.jpg').then((img) => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawPromoFrame({
        ctx,
        width: 1280,
        height: 720,
        elapsedSec: 1.5,
        totalDurationSec: 22,
        timeline: buildPromoTimeline(22),
        isArabic: dialect !== 'en',
        darkTheme: theme === 'dark',
        heroImage: img,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [dialect, theme]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    };
  }, [audioUrl, customVideoUrl]);

  const handleDialectChange = (nextDialect: PromoDialectOption) => {
    setDialect(nextDialect);
    setScriptText(getDefaultPromoScript(nextDialect));
  };

  const generateVoiceover = async (): Promise<string | null> => {
    setAudioLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/promo-video/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptText,
          dialect,
          voiceName,
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Voiceover generation failed.');
      }
      const bytes = base64ToUint8Array(data.audioBase64);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setAudioBase64(data.audioBase64);
      setAudioModel(data.model || 'gemini-3.8-flash-tts');
      return data.audioBase64;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر توليد الصوت الإعلاني حالياً.'
          : 'Unable to generate promotional voiceover.'
      );
      return null;
    } finally {
      setAudioLoading(false);
    }
  };

  const handleGenerateCustomVideo = async (includeVoice: boolean) => {
    if (!canvasRef.current || rendering) return;
    setErrorMsg(null);
    setRendering(true);
    setRenderPct(0);
    setRenderSceneLabel('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let wavB64 = audioBase64;
      if (includeVoice && !wavB64) {
        wavB64 = await generateVoiceover();
      }

      let decodedAudio: AudioBuffer | null = null;
      if (includeVoice && wavB64) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const decodeCtx = new AudioCtx();
        try {
          const bytes = base64ToUint8Array(wavB64);
          const audioCopy = new Uint8Array(bytes).buffer;
          decodedAudio = await decodeCtx.decodeAudioData(audioCopy);
        } finally {
          void decodeCtx.close().catch(() => {});
        }
      }

      const heroImage = await loadImageAsset('/src/assets/images/hero_islamic_library_1796624028466.jpg');

      const webmResult = await renderPromoVideoWebm({
        canvas: canvasRef.current,
        isArabic: dialect !== 'en',
        darkTheme: theme === 'dark',
        audioBuffer: decodedAudio,
        durationSec: decodedAudio ? undefined : 14,
        heroImage,
        onProgress: (pct, label) => {
          setRenderPct(pct);
          setRenderSceneLabel(label);
        },
        signal: controller.signal,
      });

      // Attempt fast server MP4 transcode via ffmpeg, falling back cleanly to WebM
      let finalBlob = webmResult.blob;
      let finalExt: 'mp4' | 'webm' = 'webm';
      try {
        const txRes = await fetch('/api/promo-video/transcode', {
          method: 'POST',
          headers: { 'Content-Type': 'video/webm' },
          body: webmResult.blob,
          signal: controller.signal,
        });
        if (txRes.ok) {
          finalBlob = await txRes.blob();
          finalExt = 'mp4';
        }
      } catch {
        // Keep browser-native WebM if server transcoding is unavailable
      }

      const outUrl = URL.createObjectURL(finalBlob);
      setCustomVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return outUrl;
      });
      setCustomVideoExt(finalExt);
      setRenderPct(100);
    } catch (err) {
      if (err instanceof Error && err.message.includes('aborted')) {
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isAr
          ? 'حدث خطأ أثناء توليد الفيديو.'
          : 'Unable to render promotional video.'
      );
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="space-y-8">
      {/* Official Ready-to-Watch & Download Showcase Video */}
      <section className="rounded-xl border border-[#B68D40]/40 bg-white dark:bg-[#0D1D17] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
              <Film className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'الفيديو التعريفي الرسمي · صوت إعلاني حماسي بالعامية السودانية'
                  : 'Official Showcase Video · Sudanese Arabic Promotional Voiceover'}
              </span>
            </div>
            <h1 className="font-display-editorial text-2xl sm:text-3xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr
                ? 'فيديو تعريفي بموقع المسيح عليه السلام وأقسامه وطريقة المساهمة'
                : 'Al-Masih (AS) Website Showcase & Contribution Guide'}
            </h1>
            <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
              {isAr
                ? 'شاهد أو نزّل الفيديو الترويجي الذي يعرض اسم الموقع، الأقسام الاثني عشر، المحادثة المعرفية الذكية، وطريقة المساهمة الطوعية عبر بنك الخرطوم (2813955) بصوت إعلاني حماسي بالعامية السودانية.'
                : 'Watch or download the promotional HD video showcasing Al-Masih (AS) Website, its 12 modules, live AI chat, and Bank of Khartoum (2813955) voluntary contribution guide with Sudanese Arabic voiceover.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {officialAvailable && (
              <a
                href="/media/al-masih-promo.mp4"
                download="al-masih-promo.mp4"
                data-testid="download-official-promo-btn"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-[#E5C76B]" />
                <span>{isAr ? 'تنزيل الفيديو (MP4)' : 'Download Video (MP4)'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onNavigateSupport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[#B68D40]/60 text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#FAF6EA] dark:hover:bg-[#10261D] transition-colors whitespace-nowrap cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>{isAr ? 'صفحة المساهمة' : 'Support Page'}</span>
            </button>
          </div>
        </div>

        {officialAvailable ? (
          <div className="rounded-xl overflow-hidden border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#07130F]">
            <video
              controls
              playsInline
              preload="metadata"
              poster="/src/assets/images/hero_emerald_library_1796642978076.jpg"
              src="/media/al-masih-promo.mp4"
              onError={() => setOfficialAvailable(false)}
              data-testid="official-promo-video-player"
              className="w-full aspect-video max-h-[540px] object-contain bg-[#07130F]"
            />
          </div>
        ) : (
          <div className="rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#091812] p-5 text-sm text-[#57534E] dark:text-[#D6D3CD]">
            {isAr
              ? 'يمكنك توليد الفيديو الترويجي وتنزيله مباشرة من استوديو التوليد بالأسفل.'
              : 'Use the Interactive Video Generator Studio below to render and download your video.'}
          </div>
        )}

        {/* Quick 4-Scene Breakdown & Contribution Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          {PROMO_VIDEO_SCENES.map((scene) => (
            <div
              key={scene.id}
              className="p-4 rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#091812] space-y-1.5"
            >
              <p className="text-xs font-mono-tabular font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                {scene.indexLabel}
              </p>
              <h2 className="text-sm font-bold text-[#064E3B] dark:text-white">
                {isAr ? scene.titleAr : scene.titleEn}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed line-clamp-3">
                {isAr ? scene.subtitleAr : scene.subtitleEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Custom Sudanese Voiceover & HD Video Generator Studio */}
      <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E4DC] dark:border-emerald-900/60 pb-4">
          <div>
            <h2 className="font-display-editorial text-xl sm:text-2xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr
                ? 'استوديو توليد فيديو مخصص بالصوت الإعلاني السوداني'
                : 'Custom Sudanese Voiceover & Promo Video Generator'}
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D6D3CD] mt-1">
              {isAr
                ? 'عدّل النص الإعلاني واختر نبرة صوت الرجل السوداني الحماسية ثم ولّد فيديو جديداً قابلاً للتنزيل.'
                : 'Customize the promotional script, generate male Sudanese Gemini voiceover audio, and export a downloadable HD video.'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#064E3B] dark:text-[#E5C76B] font-semibold">
            <Landmark className="w-4 h-4" />
            <span>
              {isAr
                ? `بنك الخرطوم · رقم الحساب ${BANK_OF_KHARTOUM_ACCOUNT}`
                : `Bank of Khartoum · ${BANK_OF_KHARTOUM_ACCOUNT}`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="promo-dialect-select"
                  className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3CD] mb-1"
                >
                  {isAr ? 'أسلوب النص واللهجة' : 'Script Style & Dialect'}
                </label>
                <select
                  id="promo-dialect-select"
                  value={dialect}
                  onChange={(e) => handleDialectChange(e.target.value as PromoDialectOption)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-white"
                >
                  <option value="sudanese">
                    {isAr ? 'سودانية حماسية (إعلانية)' : 'Sudanese Arabic (Promotional)'}
                  </option>
                  <option value="standard">
                    {isAr ? 'العربية الفصحى' : 'Modern Standard Arabic'}
                  </option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="promo-voice-select"
                  className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3CD] mb-1"
                >
                  {isAr ? 'صوت المعلّق (رجل)' : 'Male Voice Persona'}
                </label>
                <select
                  id="promo-voice-select"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value as PromoVoiceOption)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-white"
                >
                  <option value="Fenrir">
                    {isAr ? 'Fenrir — صوت رجل إعلاني حماسي' : 'Fenrir — Energetic Male'}
                  </option>
                  <option value="Charon">
                    {isAr ? 'Charon — صوت رجل رخيم وواثق' : 'Charon — Deep Authoritative'}
                  </option>
                  <option value="Puck">
                    {isAr ? 'Puck — صوت شاب حيوي' : 'Puck — Bright Upbeat'}
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="promo-script-textarea"
                className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3CD] mb-1"
              >
                {isAr ? 'نص التعليق الصوتي الإعلاني' : 'Promotional Voiceover Script'}
              </label>
              <textarea
                id="promo-script-textarea"
                rows={6}
                value={scriptText}
                onChange={(e) => {
                  setScriptText(e.target.value);
                  setAudioBase64(null);
                }}
                className="w-full p-3 text-sm leading-relaxed rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-white"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={audioLoading || rendering || scriptText.trim().length < 10}
                onClick={() => void generateVoiceover()}
                data-testid="generate-sudanese-voice-btn"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-[#064E3B] dark:border-[#B68D40] text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#FAF6EA] dark:hover:bg-[#10261D] disabled:opacity-50 cursor-pointer"
              >
                {audioLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>
                  {audioLoading
                    ? isAr
                      ? 'جاري توليد الصوت السوداني الحماسي...'
                      : 'Generating Sudanese Male Voiceover...'
                    : isAr
                    ? '1. توليد الصوت الإعلاني السوداني (رجل)'
                    : '1. Generate Sudanese Male Voiceover'}
                </span>
              </button>

              {audioUrl && (
                <div className="p-3 rounded-lg border border-[#B68D40]/40 bg-[#FAF8F3] dark:bg-[#07130F] space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#D6D3CD]">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Volume2 className="w-3.5 h-3.5 text-[#B68D40]" />
                      {isAr ? 'الصوت الإعلاني جاهز' : 'Voiceover Ready'}
                      {audioModel ? ` · ${audioModel}` : ''}
                    </span>
                    <a
                      href={audioUrl}
                      download="al-masih-sudanese-voiceover.wav"
                      className="text-[#064E3B] dark:text-[#E5C76B] font-semibold hover:underline"
                    >
                      {isAr ? 'تنزيل الصوت (WAV)' : 'Download WAV'}
                    </a>
                  </div>
                  <audio controls src={audioUrl} className="w-full h-9" />
                </div>
              )}

              <button
                type="button"
                disabled={rendering || audioLoading || scriptText.trim().length < 10}
                onClick={() => void handleGenerateCustomVideo(true)}
                data-testid="generate-custom-video-btn"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                {rendering ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E5C76B]" />
                ) : (
                  <Play className="w-4 h-4 text-[#E5C76B]" />
                )}
                <span>
                  {rendering
                    ? isAr
                      ? `جاري تصدير الفيديو (${renderPct}%)...`
                      : `Rendering Video (${renderPct}%)...`
                    : isAr
                    ? '2. توليد وتصدير الفيديو بالصوت السوداني'
                    : '2. Generate & Export Video with Voiceover'}
                </span>
              </button>

              {rendering && (
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-[#E7E4DC] dark:bg-emerald-950 overflow-hidden">
                    <div
                      className="h-full bg-[#B68D40] transition-all duration-200"
                      style={{ width: `${renderPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] flex items-center justify-between">
                    <span>{renderSceneLabel}</span>
                    <span className="font-mono-tabular">{renderPct}%</span>
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}
            </div>
          </div>

          {/* Canvas & Custom Rendered Video Preview Column */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl overflow-hidden border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#07130F]">
              {customVideoUrl ? (
                <video
                  controls
                  playsInline
                  preload="auto"
                  src={customVideoUrl}
                  data-testid="custom-promo-video-player"
                  className="w-full aspect-video object-contain bg-[#07130F]"
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  data-testid="promo-studio-canvas"
                  className="w-full aspect-video block bg-[#07130F]"
                />
              )}
            </div>

            {customVideoUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-[#B68D40]/45 bg-[#FAF6EA] dark:bg-[#091812]">
                <span className="text-sm font-semibold text-[#064E3B] dark:text-[#E5C76B]">
                  {isAr
                    ? `تم توليد الفيديو بنجاح (${customVideoExt.toUpperCase()})!`
                    : `Custom Promo Video Ready (${customVideoExt.toUpperCase()})!`}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
                      setCustomVideoUrl(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#064E3B]/25 text-[#064E3B] dark:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'العودة للاستوديو' : 'Back to Studio'}</span>
                  </button>
                  <a
                    href={customVideoUrl}
                    download={`al-masih-custom-promo.${customVideoExt}`}
                    data-testid="download-custom-promo-btn"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white"
                  >
                    <Download className="w-4 h-4 text-[#E5C76B]" />
                    <span>
                      {isAr
                        ? `تنزيل الفيديو (${customVideoExt.toUpperCase()})`
                        : `Download (${customVideoExt.toUpperCase()})`}
                    </span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
