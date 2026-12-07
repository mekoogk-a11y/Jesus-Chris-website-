import { ThinkingLevel } from '@google/genai';
import type { SupportedLanguage } from '../types/knowledge.ts';
import type { GroundingSource, KnowledgeClassification } from '../types/eissa.ts';
import {
  EISSA_SYSTEM_INSTRUCTION,
  getGeminiClient,
  getRuntimeGeminiConfig,
  trimConversationContext,
  type ContextTurnInput,
} from './GeminiService.ts';
import { recordErrorTelemetry, recordRequestTelemetry } from './TelemetryService.ts';

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractSiteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

const ACADEMIC_DOMAINS = [
  'britannica.com',
  'vatican.va',
  'biblegateway.com',
  'quran.com',
  'sunnah.com',
  'oxfordbibliographies.com',
  'stanford.edu',
  'harvard.edu',
  'cambridge.org',
  'ox.ac.uk',
  'loc.gov',
  'bl.uk',
  'newadvent.org',
  'ccel.org',
  'islamweb.net',
  'dorar.net',
];

export function classifyGroundingDomain(url: string): KnowledgeClassification {
  const site = extractSiteName(url).toLowerCase();
  if (ACADEMIC_DOMAINS.some((d) => site === d || site.endsWith(`.${d}`))) {
    return 'verified';
  }
  if (site.endsWith('.edu') || site.endsWith('.ac.uk') || site.endsWith('.org')) {
    return 'interpretation';
  }
  return 'under_review';
}

export function extractGroundedSources(chunks: unknown): GroundingSource[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const raw of chunks) {
    if (!raw || typeof raw !== 'object') continue;
    const web = (raw as { web?: { uri?: string; title?: string } }).web;
    if (!web?.uri) continue;

    const cleanUrl = sanitizeExternalUrl(web.uri);
    if (!cleanUrl || seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);

    const title = (web.title || extractSiteName(cleanUrl)).trim().slice(0, 220);
    sources.push({
      title,
      siteName: extractSiteName(cleanUrl),
      url: cleanUrl,
      classification: classifyGroundingDomain(cleanUrl),
    });
  }

  return sources.slice(0, 12);
}

export interface GroundedResearchOptions {
  query: string;
  language: SupportedLanguage;
  history?: ContextTurnInput[];
  kbContextJson?: string;
  signal?: AbortSignal;
  onChunk: (delta: string) => void;
}

export interface GroundedResearchResult {
  ok: boolean;
  answer: string;
  sources: GroundingSource[];
  modelUsed: string;
  ttftMs: number;
  searchMs: number;
  totalMs: number;
  errorCode?: string;
  errorMessage?: string;
}

export async function runGoogleGroundedResearch(
  options: GroundedResearchOptions
): Promise<GroundedResearchResult> {
  const startTime = Date.now();
  const cfg = getRuntimeGeminiConfig();
  const ai = getGeminiClient();

  if (!ai) {
    const totalMs = Date.now() - startTime;
    recordErrorTelemetry({
      route: '/api/research',
      code: 'MISSING_KEY',
      message: 'GEMINI_API_KEY is missing; Google Search grounding unavailable.',
    });
    recordRequestTelemetry({
      route: '/api/research',
      mode: 'google_grounded',
      model: cfg.model,
      ttftMs: 0,
      totalMs,
      searchMs: 0,
      ok: false,
    });
    return {
      ok: false,
      answer: '',
      sources: [],
      modelUsed: cfg.model,
      ttftMs: 0,
      searchMs: 0,
      totalMs,
      errorCode: 'MISSING_KEY',
      errorMessage: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  const trimmedHistory = trimConversationContext(options.history || []);
  const contents = [
    ...trimmedHistory.map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    })),
    {
      role: 'user',
      parts: [
        {
          text:
            `Response Language: ${options.language}\n` +
            `Task: Perform grounded Google Search verification to answer objectively, citing primary biblical/historical texts separately from theological interpretations and scholarly debate. Never invent citations.\n\n` +
            (options.kbContextJson && options.kbContextJson !== '[]'
              ? `CURATED_KNOWLEDGE_CONTEXT:\n${options.kbContextJson}\n\n`
              : '') +
            `USER_QUESTION:\n${options.query}`,
        },
      ],
    },
  ];

  const candidateModels =
    cfg.model === 'gemini-4-hydrogen'
      ? (['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const)
      : ([cfg.model] as const);

  let lastErrorCode = 'SEARCH_ERROR';
  let lastErrorMessage = 'Google Search Grounding request failed.';
  let lastModelUsed: string = cfg.model;

  for (let idx = 0; idx < candidateModels.length; idx++) {
    const activeModel = candidateModels[idx];
    lastModelUsed = activeModel;
    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), 18_000);
    const onExternalAbort = () => timeoutController.abort();
    options.signal?.addEventListener('abort', onExternalAbort, { once: true });

    let firstTokenTime: number | null = null;
    let accumulated = '';
    const allGroundingChunks: unknown[] = [];

    try {
      const stream = await ai.models.generateContentStream({
        model: activeModel,
        contents,
        config: {
          systemInstruction: EISSA_SYSTEM_INSTRUCTION,
          tools: [{ googleSearch: {} }],
          ...(activeModel === 'gemini-3.1-flash-lite'
            ? {}
            : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          abortSignal: timeoutController.signal,
        },
      });

      for await (const chunk of stream) {
        if (options.signal?.aborted) {
          throw new Error('REQUEST_ABORTED');
        }
        const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(chunks)) {
          allGroundingChunks.push(...chunks);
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
      const searchMs = firstTokenTime !== null ? firstTokenTime - startTime : totalMs;
      const sources = extractGroundedSources(allGroundingChunks);

      recordRequestTelemetry({
        route: '/api/research',
        mode: 'google_grounded',
        model: activeModel,
        ttftMs,
        totalMs,
        searchMs,
        ok: Boolean(accumulated.trim()),
      });

      return {
        ok: Boolean(accumulated.trim()),
        answer: accumulated,
        sources,
        modelUsed: activeModel,
        ttftMs,
        searchMs,
        totalMs,
      };
    } catch (err: unknown) {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);

      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      const totalMs = Date.now() - startTime;

      if (options.signal?.aborted || lower.includes('request_aborted')) {
        return {
          ok: false,
          answer: accumulated,
          sources: extractGroundedSources(allGroundingChunks),
          modelUsed: activeModel,
          ttftMs: 0,
          searchMs: 0,
          totalMs,
          errorCode: 'ABORTED',
          errorMessage: 'Search request cancelled.',
        };
      }

      const isRetryable =
        accumulated.length === 0 &&
        idx < candidateModels.length - 1 &&
        (lower.includes('429') ||
          lower.includes('resource_exhausted') ||
          lower.includes('503') ||
          lower.includes('abort') ||
          lower.includes('timeout'));

      if (isRetryable) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }

      lastErrorCode =
        lower.includes('429') || lower.includes('resource_exhausted')
          ? 'QUOTA_EXCEEDED'
          : 'SEARCH_ERROR';
      lastErrorMessage =
        lastErrorCode === 'QUOTA_EXCEEDED'
          ? 'Google Search Grounding quota exceeded temporarily.'
          : 'Google Search Grounding request failed.';

      recordErrorTelemetry({ route: '/api/research', code: lastErrorCode, message: msg.slice(0, 220) });
      recordRequestTelemetry({
        route: '/api/research',
        mode: 'google_grounded',
        model: activeModel,
        ttftMs: 0,
        totalMs,
        searchMs: 0,
        ok: false,
      });

      return {
        ok: false,
        answer: accumulated,
        sources: extractGroundedSources(allGroundingChunks),
        modelUsed: activeModel,
        ttftMs: 0,
        searchMs: 0,
        totalMs,
        errorCode: lastErrorCode,
        errorMessage: lastErrorMessage,
      };
    }
  }

  return {
    ok: false,
    answer: '',
    sources: [],
    modelUsed: lastModelUsed,
    ttftMs: 0,
    searchMs: 0,
    totalMs: Date.now() - startTime,
    errorCode: lastErrorCode,
    errorMessage: lastErrorMessage,
  };
}
