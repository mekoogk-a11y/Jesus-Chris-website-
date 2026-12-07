import type { SupportedLanguage } from '../types/knowledge.ts';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [alt: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isBrowserSttSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function isBrowserTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(lang: SupportedLanguage): SpeechSynthesisVoice[] {
  if (!isBrowserTtsSupported()) return [];
  const all = window.speechSynthesis.getVoices();
  const prefix = lang === 'ar' || lang === 'ur' ? 'ar' : lang === 'en' ? 'en' : lang;
  const matched = all.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  return matched.length > 0 ? matched : all;
}

let activeRecognition: BrowserSpeechRecognition | null = null;
let activeMediaRecorder: MediaRecorder | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let ttsStoppedManually = false;

export function stopAllVoiceActivity(): void {
  ttsStoppedManually = true;
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {
      // ignore
    }
    activeRecognition = null;
  }
  if (activeMediaRecorder && activeMediaRecorder.state !== 'inactive') {
    try {
      activeMediaRecorder.stop();
    } catch {
      // ignore
    }
    activeMediaRecorder = null;
  }
  if (isBrowserTtsSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
}

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[#*_>`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface StartDictationOptions {
  lang: SupportedLanguage;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}

export function startVoiceDictation(options: StartDictationOptions): () => void {
  stopAllVoiceActivity();
  const Ctor = getSpeechRecognitionCtor();

  if (Ctor) {
    try {
      const rec = new Ctor();
      activeRecognition = rec;
      rec.lang = options.lang === 'ar' || options.lang === 'ur' ? 'ar-SA' : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;

      let finalTranscript = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + piece;
          } else {
            interim += piece;
          }
        }
        if (interim.trim()) options.onInterim(interim.trim());
        if (finalTranscript.trim()) options.onFinal(finalTranscript.trim());
      };

      rec.onerror = (ev) => {
        const errCode = ev?.error || 'unknown';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          options.onError(
            options.lang === 'ar'
              ? 'تم رفض إذن الميكروفون. يمكنك الكتابة النصية مباشرةً أو السماح بالإذن من المتصفح.'
              : 'Microphone permission was denied. You can continue using text chat or enable mic access.'
          );
        } else if (errCode !== 'aborted') {
          options.onError(
            options.lang === 'ar'
              ? 'تعذر التقاط الصوت. تأكد من الميكروفون أو اكتب سؤالك نصياً.'
              : 'Unable to capture audio clearly. Please try again or type your question.'
          );
        }
        options.onEnd();
      };

      rec.onend = () => {
        activeRecognition = null;
        options.onEnd();
      };

      rec.start();
      return () => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      };
    } catch {
      options.onError(
        options.lang === 'ar'
          ? 'تعذر بدء التعرف على الصوت في هذا المتصفح.'
          : 'Could not start speech recognition in this browser.'
      );
      options.onEnd();
      return () => {};
    }
  }

  // Fallback: MediaRecorder -> /api/speech (Gemini STT)
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
    let streamRef: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        streamRef = stream;
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType });
        activeMediaRecorder = recorder;
        const chunks: BlobPart[] = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((tr) => tr.stop());
          activeMediaRecorder = null;
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size < 200) {
            options.onEnd();
            return;
          }
          try {
            const buffer = await blob.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            const base64Audio = btoa(bin);
            const res = await fetch('/api/speech', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'transcribe',
                base64Audio,
                mimeType,
                language: options.lang,
              }),
            });
            const data = (await res.json()) as { text?: string; error?: string };
            if (res.ok && data.text) {
              options.onFinal(data.text);
            } else {
              options.onError(data.error || 'Voice transcription unavailable.');
            }
          } catch {
            options.onError('Network error while transcribing audio.');
          } finally {
            options.onEnd();
          }
        };

        recorder.start();
      })
      .catch(() => {
        options.onError(
          options.lang === 'ar'
            ? 'تعذر الوصول للميكروفون. الكتابة النصية متاحة دائماً.'
            : 'Microphone access denied or unavailable. Text input remains available.'
        );
        options.onEnd();
      });

    return () => {
      if (activeMediaRecorder && activeMediaRecorder.state !== 'inactive') {
        activeMediaRecorder.stop();
      }
      streamRef?.getTracks().forEach((t) => t.stop());
    };
  }

  options.onError(
    options.lang === 'ar'
      ? 'الإدخال الصوتي غير مدعوم في هذا المتصفح؛ يمكنك استخدام الكتابة النصية.'
      : 'Voice input is not supported in this browser; please type your question.'
  );
  options.onEnd();
  return () => {};
}

export interface SpeakOptions {
  text: string;
  lang: SupportedLanguage;
  voiceURI?: string;
  rate?: number;
  preferServerAudio?: boolean;
  onSegment?: (segment: string, progress: number) => void;
  onEnd: () => void;
  onError?: (msg: string) => void;
}

export async function speakAnswer(options: SpeakOptions): Promise<void> {
  stopAllVoiceActivity();
  ttsStoppedManually = false;

  const clean = stripMarkdownForSpeech(options.text);
  if (!clean) {
    options.onEnd();
    return;
  }

  // Optional Gemini server WAV TTS when explicitly preferred or browser lacks speechSynthesis
  if (options.preferServerAudio || !isBrowserTtsSupported()) {
    try {
      const res = await fetch('/api/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'tts',
          text: clean.slice(0, 1100),
          language: options.lang,
        }),
      });
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string; error?: string };
      if (res.ok && data.audioBase64 && !ttsStoppedManually) {
        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        activeAudioEl = audio;
        options.onSegment?.(clean.slice(0, 180), 50);
        audio.onended = () => {
          activeAudioEl = null;
          options.onSegment?.('', 100);
          options.onEnd();
        };
        audio.onerror = () => {
          activeAudioEl = null;
          options.onError?.('Audio playback failed.');
          options.onEnd();
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speechSynthesis if available
    }
  }

  if (!isBrowserTtsSupported()) {
    options.onError?.(
      options.lang === 'ar'
        ? 'النطق الصوتي غير متوفر حالياً في هذا المتصفح.'
        : 'Speech synthesis is unavailable in this browser.'
    );
    options.onEnd();
    return;
  }

  // Split into sentence chunks <= 220 chars so Chrome/Android speechSynthesis never stalls
  const rawSentences = clean.split(/(?<=[.!؟\n])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const s of rawSentences) {
    if ((buf + ' ' + s).length > 220 && buf) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = (buf ? buf + ' ' : '') + s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());

  const voices = getAvailableVoices(options.lang);
  const selectedVoice = options.voiceURI
    ? voices.find((v) => v.voiceURI === options.voiceURI)
    : voices[0];

  let idx = 0;
  const speakNext = () => {
    if (ttsStoppedManually || idx >= chunks.length) {
      options.onSegment?.('', 100);
      options.onEnd();
      return;
    }
    const segment = chunks[idx];
    const progress = Math.round(((idx + 1) / chunks.length) * 100);
    options.onSegment?.(segment, progress);

    const utter = new SpeechSynthesisUtterance(segment);
    utter.lang = options.lang === 'ar' || options.lang === 'ur' ? 'ar-SA' : 'en-US';
    utter.rate = options.rate ?? 1;
    if (selectedVoice) utter.voice = selectedVoice;

    utter.onend = () => {
      idx += 1;
      speakNext();
    };
    utter.onerror = () => {
      if (!ttsStoppedManually) {
        options.onError?.(
          options.lang === 'ar' ? 'توقفت القراءة الصوتية.' : 'Audio playback interrupted.'
        );
      }
      options.onEnd();
    };
    window.speechSynthesis.speak(utter);
  };

  speakNext();
}
