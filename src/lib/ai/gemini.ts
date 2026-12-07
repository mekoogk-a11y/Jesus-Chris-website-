import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { IntegrationStatus, SupportedLanguage } from '../../types/knowledge.ts';
import {
  ALLOWED_GEMINI_MODELS,
  getRuntimeGeminiConfig,
  isGeminiApiKeyConfigured,
  type ValidGeminiModel,
} from '../../services/GeminiService.ts';

export type SupportedGeminiModel = ValidGeminiModel;

export function resolveGeminiModel(): SupportedGeminiModel {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && (ALLOWED_GEMINI_MODELS as readonly string[]).includes(configured)) {
    return configured as SupportedGeminiModel;
  }
  return getRuntimeGeminiConfig().model;
}

export function isGeminiConfigured(): boolean {
  return isGeminiApiKeyConfigured();
}

export function getGeminiIntegrationStatus(): IntegrationStatus {
  const configured = isGeminiConfigured();
  const model = resolveGeminiModel();
  return {
    id: 'gemini',
    name: 'Gemini AI Synthesis Engine',
    envVar: 'GEMINI_API_KEY',
    configured,
    connected: configured,
    status: configured ? 'connected' : 'unconfigured',
    message: configured
      ? `Configured on server using validated model "${model}".`
      : 'GEMINI_API_KEY is not configured. Add it in server environment / Settings > Secrets to enable AI synthesis.',
    checkedAt: new Date().toISOString(),
  };
}

export async function verifyGeminiLive(): Promise<IntegrationStatus> {
  const model = resolveGeminiModel();
  if (!isGeminiConfigured()) {
    return getGeminiIntegrationStatus();
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!.trim(),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    await withTimeout(ai.models.get({ model }), 6000);
    return {
      id: 'gemini',
      name: 'Gemini AI Synthesis Engine',
      envVar: 'GEMINI_API_KEY',
      configured: true,
      connected: true,
      status: 'connected',
      message: `Live verification succeeded for model "${model}".`,
      checkedAt: new Date().toISOString(),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Verification failed';
    const lower = msg.toLowerCase();
    const cleanMsg =
      lower.includes('403') || lower.includes('api_key_invalid')
        ? 'Configured GEMINI_API_KEY was rejected during live probe.'
        : lower.includes('429') || lower.includes('resource_exhausted')
        ? `Model "${model}" reachable, but sandbox quota is currently throttled.`
        : `Live probe encountered an upstream error for "${model}".`;

    return {
      id: 'gemini',
      name: 'Gemini AI Synthesis Engine',
      envVar: 'GEMINI_API_KEY',
      configured: true,
      connected: false,
      status: 'error',
      message: cleanMsg,
      checkedAt: new Date().toISOString(),
    };
  }
}

const SYSTEM_INSTRUCTION = `You are the Knowledge Engine for موقع المسيح عليه السلام (Al-Masih (AS) Website), an academic encyclopedia assistant specializing strictly in Isa ibn Maryam (AS), Maryam (AS), Christianity, the Bible, and early Church history.

MANDATORY RULES:
1. NEVER invent, alter, or guess any Quranic verse, Biblical passage, Hadith text, Tafsir quote, or historical reference.
2. ONLY cite and synthesize from the VERIFIED_SOURCES JSON packet supplied in the prompt. If VERIFIED_SOURCES has no matching records or insufficientEvidence is true, explicitly state in the user's language that there is insufficient verified evidence in the Knowledge Base.
3. Clearly separate: (a) Primary Religious Texts, (b) Classical Exegesis/Theology, and (c) Historical/Comparative Analysis.
4. NEVER translate Quranic Arabic or Hadith Arabic automatically without keeping the original Arabic text and naming the verified translator/source provided in VERIFIED_SOURCES.
5. NEVER depict or describe physical portraits of prophets or Maryam (AS).
6. Respond in the requested responseLanguage with scholarly clarity, conciseness, and precision.`;

export interface GeminiSynthesisResult {
  ok: boolean;
  text?: string;
  model: SupportedGeminiModel;
  errorCode?: 'MISSING_KEY' | 'INVALID_KEY' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'UPSTREAM_ERROR';
  errorMessage?: string;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function synthesizeGroundedAnswer(params: {
  query: string;
  language: SupportedLanguage;
  groundedContextPrompt: string;
}): Promise<GeminiSynthesisResult> {
  const model = resolveGeminiModel();
  if (!isGeminiConfigured()) {
    return {
      ok: false,
      model,
      errorCode: 'MISSING_KEY',
      errorMessage: 'GEMINI_API_KEY is missing or unconfigured on the server.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const userPrompt = `USER_QUESTION (${params.language}):\n${params.query}\n\nVERIFIED_SOURCES_JSON:\n${params.groundedContextPrompt}`;

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        25000
      );

      const text = response.text?.trim();
      if (!text) {
        return {
          ok: false,
          model,
          errorCode: 'UPSTREAM_ERROR',
          errorMessage: 'Gemini returned an empty response.',
        };
      }

      return {
        ok: true,
        model,
        text,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const lower = message.toLowerCase();

      if (lower.includes('gemini_timeout')) {
        return {
          ok: false,
          model,
          errorCode: 'TIMEOUT',
          errorMessage: 'The AI synthesis request timed out after 25 seconds.',
        };
      }
      if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
        return {
          ok: false,
          model,
          errorCode: 'INVALID_KEY',
          errorMessage: 'Gemini API rejected the configured server key.',
        };
      }
      if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('503')) {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        return {
          ok: false,
          model,
          errorCode: 'QUOTA_EXCEEDED',
          errorMessage: 'Gemini API quota or rate limit exceeded.',
        };
      }
      return {
        ok: false,
        model,
        errorCode: 'UPSTREAM_ERROR',
        errorMessage: 'Gemini API request failed due to an upstream error.',
      };
    }
  }

  return {
    ok: false,
    model,
    errorCode: 'UPSTREAM_ERROR',
    errorMessage: 'Gemini synthesis could not be completed.',
  };
}
