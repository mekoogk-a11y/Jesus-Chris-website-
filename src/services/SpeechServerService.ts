import { GoogleGenAI } from '@google/genai';
import { getGeminiClient, isGeminiApiKeyConfigured } from './GeminiService.ts';
import { recordErrorTelemetry } from './TelemetryService.ts';

let sharedTtsClient: GoogleGenAI | null = null;
let lastTtsKey = '';

function getTtsClient(): GoogleGenAI | null {
  if (!isGeminiApiKeyConfigured()) return null;
  const key = process.env.GEMINI_API_KEY!.trim();
  if (!sharedTtsClient || lastTtsKey !== key) {
    lastTtsKey = key;
    // speechMetadata and speechConfig require v1beta in @google/genai >= 3.0.0
    sharedTtsClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedTtsClient;
}

export async function transcribeAudioWithGemini(params: {
  base64Audio: string;
  mimeType: string;
  languageHint?: string;
}): Promise<{ ok: boolean; text?: string; error?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.' };
  }

  try {
    const allowedMime = ['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'].includes(
      params.mimeType
    )
      ? params.mimeType
      : 'audio/webm';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: allowedMime,
              data: params.base64Audio,
            },
          },
          {
            text:
              params.languageHint === 'en'
                ? 'Transcribe this audio accurately in English or Arabic. Output only the spoken transcript.'
                : 'فرّغ هذا التسجيل الصوتي بدقة باللغة العربية أو الإنجليزية وأعد النص المنطوق فقط.',
          },
        ],
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return { ok: false, error: 'No speech recognized in audio clip.' };
    }
    return { ok: true, text };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Transcription error';
    recordErrorTelemetry({ route: '/api/speech', code: 'STT_ERROR', message: msg });
    return { ok: false, error: 'Audio transcription failed.' };
  }
}

export async function generateSpeechWithGemini(params: {
  text: string;
  language?: string;
  voiceName?: string;
}): Promise<{ ok: boolean; audioBase64?: string; mimeType?: string; error?: string }> {
  const ttsAi = getTtsClient();
  if (!ttsAi) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.' };
  }

  const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
  const voiceName =
    params.voiceName && (allowedVoices as readonly string[]).includes(params.voiceName)
      ? params.voiceName
      : 'Kore';

  const cleanText = params.text.replace(/[#*_`>~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1200);
  if (!cleanText) {
    return { ok: false, error: 'Text is empty.' };
  }

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style:
                  params.language === 'en'
                    ? 'Clear, calm, articulate academic narrator'
                    : 'نبرة علمية هادئة وواضحة وموزونة باللغة العربية الفصحى',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioBase64) {
      return { ok: false, error: 'TTS model returned no audio.' };
    }

    return {
      ok: true,
      audioBase64,
      mimeType: 'audio/wav',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'TTS error';
    recordErrorTelemetry({ route: '/api/speech', code: 'TTS_ERROR', message: msg });
    return { ok: false, error: 'Speech synthesis failed.' };
  }
}

export async function generatePromoVoiceoverWithGemini(params: {
  script: string;
  dialect?: 'sudanese' | 'standard' | 'en';
  voiceName?: string;
}): Promise<{ ok: boolean; audioBase64?: string; mimeType?: string; model?: string; error?: string }> {
  const ttsAi = getTtsClient();
  if (!ttsAi) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.' };
  }

  const allowedMalePromoVoices = ['Fenrir', 'Charon', 'Puck'] as const;
  const voiceName =
    params.voiceName && (allowedMalePromoVoices as readonly string[]).includes(params.voiceName)
      ? params.voiceName
      : 'Fenrir';

  const cleanScript = params.script.replace(/[#*_`>~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1400);
  if (cleanScript.length < 10) {
    return { ok: false, error: 'Promotional script is too short.' };
  }

  const stylePrompt =
    params.dialect === 'en'
      ? 'Enthusiastic, high-energy, warm male commercial narrator with upbeat confident promotional pacing and crisp articulation.'
      : params.dialect === 'standard'
      ? 'صوت رجل إعلاني حماسي ومشرق باللغة العربية الفصحى بنبرة ترحيبية واثقة وإيقاع ترويجي واضح وجذاب.'
      : 'صوت رجل إعلاني حماسي ومبهج بالعامية السودانية، نبرة ترحيبية قوية ودافئة ومليئة بالحماس والطاقة الإيجابية كالمذيع الإعلاني المحترف.';

  const candidateModels = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const;
  let lastError = 'Promo voiceover generation failed.';

  for (const model of candidateModels) {
    try {
      const response = await ttsAi.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanScript,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioBase64) {
        return {
          ok: true,
          audioBase64,
          mimeType: 'audio/wav',
          model,
        };
      }
      lastError = `Model ${model} returned no audio data.`;
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : 'Promo TTS upstream error';
      recordErrorTelemetry({ route: '/api/promo-video/voiceover', code: 'PROMO_TTS_ERROR', message: lastError });
    }
  }

  return { ok: false, error: lastError };
}

