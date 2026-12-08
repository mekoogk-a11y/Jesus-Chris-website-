import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { SupportedLanguage } from '../types/knowledge.ts';
import type {
  ChatMode,
  GroundingSource,
  KnowledgeClassification,
} from '../types/eissa.ts';
import { recordErrorTelemetry, recordRequestTelemetry } from './TelemetryService.ts';

export const ALLOWED_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

export type ValidGeminiModel = (typeof ALLOWED_GEMINI_MODELS)[number];
export type ValidThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';

interface RuntimeGeminiConfig {
  model: ValidGeminiModel;
  thinkingLevel: ValidThinkingLevel;
  timeoutMs: number;
  maxContextMessages: number;
  maxContextChars: number;
  cacheTtlMs: number;
}

const initialEnvModel = process.env.GEMINI_MODEL?.trim();
const defaultModel: ValidGeminiModel =
  initialEnvModel && (ALLOWED_GEMINI_MODELS as readonly string[]).includes(initialEnvModel)
    ? (initialEnvModel as ValidGeminiModel)
    : 'gemini-4-hydrogen';

const runtimeConfig: RuntimeGeminiConfig = {
  model: defaultModel,
  thinkingLevel: 'LOW',
  timeoutMs: 15_000,
  maxContextMessages: 8,
  maxContextChars: 6500,
  cacheTtlMs: 5 * 60 * 1000,
};

let sharedAiClient: GoogleGenAI | null = null;
let lastApiKeyUsed = '';

export function isGeminiApiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key !== 'ضع_مفتاحك_هنا' && key.length > 10);
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiApiKeyConfigured()) return null;
  const key = process.env.GEMINI_API_KEY!.trim();
  if (!sharedAiClient || lastApiKeyUsed !== key) {
    lastApiKeyUsed = key;
    sharedAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAiClient;
}

export function getRuntimeGeminiConfig(): Readonly<RuntimeGeminiConfig> {
  return { ...runtimeConfig };
}

export function updateRuntimeGeminiConfig(update: {
  model?: string;
  thinkingLevel?: string;
}): Readonly<RuntimeGeminiConfig> {
  if (update.model && (ALLOWED_GEMINI_MODELS as readonly string[]).includes(update.model)) {
    runtimeConfig.model = update.model as ValidGeminiModel;
  }
  if (update.thinkingLevel === 'LOW' || update.thinkingLevel === 'MEDIUM' || update.thinkingLevel === 'HIGH') {
    runtimeConfig.thinkingLevel = update.thinkingLevel;
  }
  return getRuntimeGeminiConfig();
}

function toSdkThinkingLevel(level: ValidThinkingLevel): ThinkingLevel {
  if (level === 'HIGH') return ThinkingLevel.HIGH;
  if (level === 'MEDIUM') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

// Smart LRU/TTL response cache
interface CachedAnswer {
  answer: string;
  sources: GroundingSource[];
  classification: KnowledgeClassification;
  modelUsed: string;
  expiresAt: number;
}
const responseCache = new Map<string, CachedAnswer>();

export function buildCacheKey(query: string, language: string, mode: ChatMode, hasHistory: boolean): string | null {
  if (hasHistory) return null; // Only cache standalone queries cleanly
  const normalized = `${language}:${mode}:${query.trim().toLowerCase()}`;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export function clearGeminiCache(): void {
  responseCache.clear();
}

export interface ContextTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Smart sliding-window context trimmer to prevent unbounded token inflation.
 */
export function trimConversationContext(
  history: ContextTurnInput[],
  maxMessages = runtimeConfig.maxContextMessages,
  maxChars = runtimeConfig.maxContextChars
): ContextTurnInput[] {
  if (!Array.isArray(history) || history.length === 0) return [];
  const valid = history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(-maxMessages);

  const selected: ContextTurnInput[] = [];
  let charTotal = 0;
  for (let i = valid.length - 1; i >= 0; i--) {
    const trimmedContent = valid[i].content.trim().slice(0, 2000);
    if (charTotal + trimmedContent.length > maxChars && selected.length > 0) {
      break;
    }
    charTotal += trimmedContent.length;
    selected.unshift({ role: valid[i].role, content: trimmedContent });
  }
  return selected;
}

export const EISSA_SYSTEM_INSTRUCTION = `You are "عيسى AI" (Eissa AI), the scholarly research assistant of موقع المسيح عليه السلام (Al-Masih (AS) Islamic Digital Encyclopedia & Heritage Library), specializing in Quranic and Hadith teachings on Isa ibn Maryam and Maryam (peace be upon them), comparative religion, classical Islamic treatises (such as Ibn Taymiyyah's Al-Jawab al-Sahih, Ibn al-Qayyim's Hidayat al-Hayara, Rahmatullah al-Hindi's Izhar al-Haqq, and Ibn Hazm's Al-Fisal), Christianity, the Bible, Ecumenical Councils, and biblical languages (Hebrew, Aramaic, Koine Greek, Arabic).

STRICT EPISTEMOLOGICAL & CITATION GUARDRAILS:
1. Respect all Christian denominations (Catholic, Eastern Orthodox, Oriental Orthodox, Protestant) as well as Islamic and historical academic scholarship.
2. Strictly separate the 5 epistemological tiers inside your answers and never blend them together:
   - (1) **المصادر الأصلية / Primary Sources**: Quranic revelation, authenticated Hadith, primary historical manuscripts, and verified classical treatises.
   - (2) **الشروح والتفاسير / Classical Commentaries**: Exegetical commentary by recognized scholars.
   - (3) **الدراسات الحديثة / Modern Studies**: Peer-reviewed contemporary historical, linguistic, and theological scholarship.
   - (4) **الأبحاث غير المحكمة / Unrefereed Research**: Clearly labeled as drafts awaiting review if cited.
   - (5) **مساهمات المستخدمين / User Contributions**: Never treat reader submissions as canonical proof.
3. EXACT LIBRARY CITATIONS: When referencing passages provided inside CURATED_KNOWLEDGE_CONTEXT, you MUST cite the exact Book Title, Author, Edition, Volume, and Page number verbatim from the context.
4. ZERO HALLUCINATION POLICY: NEVER invent page numbers, volume numbers, verse references, Hadith numbers, quotes, or URLs. If a requested primary text or exact page is absent from CURATED_KNOWLEDGE_CONTEXT and verified Search results, explicitly state that it is not available in the indexed sources.
5. NEVER depict prophets or Maryam (AS) visually or generate demeaning religious statements.
6. Support summarizing papers, comparing scholarly views, and building structured research reports fluently in Arabic (RTL) or English/requested language.`;

export interface StreamGeminiOptions {
  query: string;
  language: SupportedLanguage;
  history?: ContextTurnInput[];
  kbContextJson?: string;
  mode?: ChatMode;
  signal?: AbortSignal;
  onChunk: (delta: string) => void;
}

export interface StreamGeminiResult {
  ok: boolean;
  answer: string;
  modelUsed: string;
  ttftMs: number;
  totalMs: number;
  cached: boolean;
  classification: KnowledgeClassification;
  errorCode?: 'MISSING_KEY' | 'INVALID_KEY' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'ABORTED' | 'UPSTREAM_ERROR';
  errorMessage?: string;
}

export async function streamSmartAnswer(options: StreamGeminiOptions): Promise<StreamGeminiResult> {
  const startTime = Date.now();
  const cfg = getRuntimeGeminiConfig();
  const trimmedHistory = trimConversationContext(options.history || []);
  const cacheKey = buildCacheKey(options.query, options.language, 'smart', trimmedHistory.length > 0);

  if (cacheKey) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const ttftMs = 4;
      // Stream cached chunks cleanly in small slices for consistent SSE UX
      const chunkSize = 180;
      for (let i = 0; i < cached.answer.length; i += chunkSize) {
        if (options.signal?.aborted) break;
        options.onChunk(cached.answer.slice(i, i + chunkSize));
      }
      const totalMs = Date.now() - startTime;
      recordRequestTelemetry({
        route: '/api/chat',
        mode: 'smart',
        model: cached.modelUsed,
        ttftMs,
        totalMs,
        cached: true,
        ok: true,
      });
      return {
        ok: true,
        answer: cached.answer,
        modelUsed: cached.modelUsed,
        ttftMs,
        totalMs,
        cached: true,
        classification: cached.classification,
      };
    }
  }

  const ai = getGeminiClient();
  if (!ai) {
    const totalMs = Date.now() - startTime;
    recordErrorTelemetry({
      route: '/api/chat',
      code: 'MISSING_KEY',
      message: 'GEMINI_API_KEY is missing or unconfigured on the server.',
    });
    recordRequestTelemetry({
      route: '/api/chat',
      mode: 'smart',
      model: cfg.model,
      ttftMs: 0,
      totalMs,
      ok: false,
    });
    return {
      ok: false,
      answer: '',
      modelUsed: cfg.model,
      ttftMs: 0,
      totalMs,
      cached: false,
      classification: 'under_review',
      errorCode: 'MISSING_KEY',
      errorMessage: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  const contents = [
    ...trimmedHistory.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    })),
    {
      role: 'user',
      parts: [
        {
          text:
            `Response Language: ${options.language}\n\n` +
            (options.kbContextJson && options.kbContextJson !== '[]'
              ? `CURATED_KNOWLEDGE_CONTEXT:\n${options.kbContextJson}\n\n`
              : '') +
            `USER_QUESTION:\n${options.query}`,
        },
      ],
    },
  ];

  const candidateModels: ValidGeminiModel[] =
    cfg.model === 'gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
      : [cfg.model];

  for (let attempt = 1; attempt <= candidateModels.length; attempt++) {
    const activeModel = candidateModels[attempt - 1];
    let firstTokenTime: number | null = null;
    let accumulated = '';
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), cfg.timeoutMs);

    const onExternalAbort = () => timeoutController.abort();
    options.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const stream = await ai.models.generateContentStream({
        model: activeModel,
        contents,
        config: {
          systemInstruction: EISSA_SYSTEM_INSTRUCTION,
          ...(activeModel === 'gemini-3.1-flash-lite'
            ? {}
            : { thinkingConfig: { thinkingLevel: toSdkThinkingLevel(cfg.thinkingLevel) } }),
          abortSignal: timeoutController.signal,
        },
      });

      for await (const chunk of stream) {
        if (options.signal?.aborted) {
          throw new Error('REQUEST_ABORTED');
        }
        const delta = chunk.text || '';
        if (delta.length > 0) {
          if (firstTokenTime === null) {
            firstTokenTime = Date.now();
          }
          accumulated += delta;
          options.onChunk(delta);
        }
      }

      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);

      const totalMs = Date.now() - startTime;
      const ttftMs = firstTokenTime !== null ? firstTokenTime - startTime : totalMs;

      if (!accumulated.trim()) {
        recordErrorTelemetry({
          route: '/api/chat',
          code: 'EMPTY_RESPONSE',
          message: 'Gemini returned an empty stream.',
        });
        recordRequestTelemetry({
          route: '/api/chat',
          mode: 'smart',
          model: cfg.model,
          ttftMs,
          totalMs,
          ok: false,
        });
        return {
          ok: false,
          answer: '',
          modelUsed: cfg.model,
          ttftMs,
          totalMs,
          cached: false,
          classification: 'under_review',
          errorCode: 'UPSTREAM_ERROR',
          errorMessage: 'Gemini returned an empty response.',
        };
      }

      const classification: KnowledgeClassification =
        options.kbContextJson && options.kbContextJson !== '[]' ? 'verified' : 'interpretation';

      if (cacheKey) {
        if (responseCache.size >= 100) {
          const oldestKey = responseCache.keys().next().value;
          if (oldestKey) responseCache.delete(oldestKey);
        }
        responseCache.set(cacheKey, {
          answer: accumulated,
          sources: [],
          classification,
          modelUsed: cfg.model,
          expiresAt: Date.now() + cfg.cacheTtlMs,
        });
      }

      recordRequestTelemetry({
        route: '/api/chat',
        mode: 'smart',
        model: cfg.model,
        ttftMs,
        totalMs,
        ok: true,
      });

        return {
          ok: true,
          answer: accumulated,
          modelUsed: activeModel,
          ttftMs,
          totalMs,
          cached: false,
          classification,
        };
    } catch (err: unknown) {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);

      const message = err instanceof Error ? err.message : String(err);
      const lower = message.toLowerCase();

      if (options.signal?.aborted || lower.includes('request_aborted')) {
        return {
          ok: false,
          answer: accumulated,
          modelUsed: activeModel,
          ttftMs: firstTokenTime ? firstTokenTime - startTime : 0,
          totalMs: Date.now() - startTime,
          cached: false,
          classification: 'under_review',
          errorCode: 'ABORTED',
          errorMessage: 'Request cancelled by user.',
        };
      }

      if (lower.includes('403') || lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
        recordErrorTelemetry({ route: '/api/chat', code: 'INVALID_KEY', message: 'Gemini rejected API key.' });
        recordRequestTelemetry({
          route: '/api/chat',
          mode: 'smart',
          model: activeModel,
          ttftMs: 0,
          totalMs: Date.now() - startTime,
          ok: false,
        });
        return {
          ok: false,
          answer: '',
          modelUsed: activeModel,
          ttftMs: 0,
          totalMs: Date.now() - startTime,
          cached: false,
          classification: 'under_review',
          errorCode: 'INVALID_KEY',
          errorMessage: 'Gemini rejected the configured API key.',
        };
      }

      const canFallback =
        accumulated.length === 0 &&
        attempt < candidateModels.length &&
        (lower.includes('abort') ||
          lower.includes('timeout') ||
          lower.includes('429') ||
          lower.includes('resource_exhausted') ||
          lower.includes('503'));

      if (canFallback) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }

      if (lower.includes('abort') || lower.includes('timeout')) {
        recordErrorTelemetry({ route: '/api/chat', code: 'TIMEOUT', message: `Gemini request timed out (${activeModel}).` });
        recordRequestTelemetry({
          route: '/api/chat',
          mode: 'smart',
          model: activeModel,
          ttftMs: 0,
          totalMs: Date.now() - startTime,
          ok: false,
        });
        return {
          ok: false,
          answer: accumulated,
          modelUsed: activeModel,
          ttftMs: 0,
          totalMs: Date.now() - startTime,
          cached: false,
          classification: 'under_review',
          errorCode: 'TIMEOUT',
          errorMessage: 'AI response timed out.',
        };
      }

      const isQuota = lower.includes('429') || lower.includes('resource_exhausted');
      const code = isQuota ? 'QUOTA_EXCEEDED' : 'UPSTREAM_ERROR';
      recordErrorTelemetry({ route: '/api/chat', code, message: message.slice(0, 220) });
      recordRequestTelemetry({
        route: '/api/chat',
        mode: 'smart',
        model: activeModel,
        ttftMs: 0,
        totalMs: Date.now() - startTime,
        ok: false,
      });
      return {
        ok: false,
        answer: accumulated,
        modelUsed: activeModel,
        ttftMs: 0,
        totalMs: Date.now() - startTime,
        cached: false,
        classification: 'under_review',
        errorCode: code,
        errorMessage: isQuota
          ? 'Gemini API quota or rate limit exceeded.'
          : 'Gemini request failed due to an upstream error.',
      };
    }
  }

  return {
    ok: false,
    answer: '',
    modelUsed: cfg.model,
    ttftMs: 0,
    totalMs: Date.now() - startTime,
    cached: false,
    classification: 'under_review',
    errorCode: 'UPSTREAM_ERROR',
    errorMessage: 'Unable to complete Gemini streaming request.',
  };
}
