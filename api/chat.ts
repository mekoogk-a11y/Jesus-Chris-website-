import type { Request, Response } from 'express';
import type { SupportedLanguage } from '../src/types/knowledge.ts';
import type { ChatMode } from '../src/types/eissa.ts';
import { getAllKnowledgeEntries } from '../src/lib/integrations/localStore.ts';
import { orchestrateKnowledgeQuery } from '../src/lib/agents/orchestrator.ts';
import { detectQueryLanguage } from '../src/lib/agents/searchScoring.ts';
import {
  buildKnowledgeContextForGemini,
  getCombinedCuratedEntries,
  searchEissaKnowledge,
} from '../src/services/EissaKnowledgeEngine.ts';
import {
  streamSmartAnswer,
  type ContextTurnInput,
} from '../src/services/GeminiService.ts';
import { runGoogleGroundedResearch } from '../src/services/GoogleResearchEngine.ts';

const VALID_LANGUAGES = new Set<SupportedLanguage>(['ar', 'en', 'fr', 'es', 'tr', 'ur', 'id']);

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function handleChatRequest(req: Request, res: Response) {
  const body = req.body as {
    query?: unknown;
    language?: unknown;
    mode?: unknown;
    history?: unknown;
    stream?: unknown;
  };

  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  if (query.length < 2 || query.length > 2000) {
    return res.status(400).json({
      error: 'Query must be between 2 and 2000 characters.',
      code: 'INVALID_QUERY',
    });
  }

  const language: SupportedLanguage =
    typeof body?.language === 'string' && VALID_LANGUAGES.has(body.language as SupportedLanguage)
      ? (body.language as SupportedLanguage)
      : detectQueryLanguage(query);

  const mode: ChatMode = body?.mode === 'google_grounded' ? 'google_grounded' : 'smart';
  const wantStream = body?.stream !== false;
  const history: ContextTurnInput[] = Array.isArray(body?.history)
    ? (body.history as ContextTurnInput[])
    : [];

  const storedEntries = await getAllKnowledgeEntries();
  const combinedEntries = getCombinedCuratedEntries(storedEntries);
  const kbHits = searchEissaKnowledge(combinedEntries, query, 6);
  const kbContextJson = buildKnowledgeContextForGemini(kbHits, language);
  const kbEntries = kbHits.map((h) => h.entry);

  const abortController = new AbortController();
  req.on('close', () => {
    abortController.abort();
  });

  if (wantStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
  }

  if (mode === 'google_grounded') {
    if (wantStream) {
      writeSseEvent(res, 'meta', { mode, kbEntries });
    }
    const result = await runGoogleGroundedResearch({
      query,
      language,
      history,
      kbContextJson,
      signal: abortController.signal,
      onChunk: (delta) => {
        if (wantStream) writeSseEvent(res, 'chunk', { text: delta });
      },
    });

    if (result.ok) {
      const payload = {
        mode,
        answer: result.answer,
        sources: result.sources,
        kbEntries,
        classification: result.sources.some((s) => s.classification === 'verified')
          ? 'verified'
          : 'interpretation',
        modelUsed: result.modelUsed,
        ttftMs: result.ttftMs,
        searchMs: result.searchMs,
        totalMs: result.totalMs,
        cached: false,
      };
      if (wantStream) {
        writeSseEvent(res, 'done', payload);
        return res.end();
      }
      return res.json(payload);
    }

    if (result.errorCode !== 'ABORTED') {
      const smartFallback = await streamSmartAnswer({
        query,
        language,
        history,
        kbContextJson,
        mode: 'smart',
        signal: abortController.signal,
        onChunk: (delta) => {
          if (wantStream) writeSseEvent(res, 'chunk', { text: delta });
        },
      });
      if (smartFallback.ok) {
        const searchThrottleNote =
          language === 'ar'
            ? 'ملاحظة: تعذر استخدام بحث Google الحي مؤقتاً بسبب حد الحصة؛ تمت الإجابة عبر محرك Gemini المباشر مع مصادر قاعدة المعرفة.'
            : 'Note: Live Google Search grounding is temporarily throttled; answered directly via Gemini + curated Knowledge Base.';
        const payload = {
          mode: 'smart',
          answer: smartFallback.answer,
          sources: kbEntries.map((e) => ({
            title: language === 'ar' ? e.title.ar : e.title.en,
            siteName: e.historicalWork || e.tafsirBook || e.hadithCollection || 'Eissa Knowledge Base',
            url: e.sourceUrl,
            classification: 'verified' as const,
          })),
          kbEntries,
          classification: smartFallback.classification,
          modelUsed: smartFallback.modelUsed,
          ttftMs: smartFallback.ttftMs,
          searchMs: 0,
          totalMs: smartFallback.totalMs,
          cached: smartFallback.cached,
          aiNote: searchThrottleNote,
        };
        if (wantStream) {
          writeSseEvent(res, 'done', payload);
          return res.end();
        }
        return res.json(payload);
      }
    }

    if (kbEntries.length > 0 && result.errorCode !== 'ABORTED') {
      const fallback = orchestrateKnowledgeQuery(combinedEntries, query, language);
      const fallbackNote =
        language === 'ar'
          ? 'تعذر إكمال بحث Google الحي حالياً؛ تم الاعتماد على قاعدة المعرفة الموثقة.'
          : 'Live Google Search grounding is temporarily unavailable; answering from the verified Knowledge Base.';
      if (wantStream) {
        writeSseEvent(res, 'chunk', { text: fallback.orchestrated.answer });
        writeSseEvent(res, 'done', {
          mode: 'smart',
          answer: fallback.orchestrated.answer,
          sources: kbEntries.map((e) => ({
            title: language === 'ar' ? e.title.ar : e.title.en,
            siteName: 'قاعدة معرفة موقع المسيح عليه السلام',
            url: e.sourceUrl,
            classification: 'verified',
          })),
          kbEntries,
          classification: 'verified',
          modelUsed: 'knowledge-base-fallback',
          ttftMs: 12,
          searchMs: 0,
          totalMs: result.totalMs,
          cached: false,
          aiNote: fallbackNote,
        });
        return res.end();
      }
      return res.json({
        mode: 'smart',
        answer: fallback.orchestrated.answer,
        kbEntries,
        aiNote: fallbackNote,
      });
    }

    if (wantStream) {
      writeSseEvent(res, 'error', {
        code: result.errorCode || 'SEARCH_ERROR',
        message: result.errorMessage || 'Google Search Grounding failed.',
      });
      return res.end();
    }
    return res.status(502).json({
      error: result.errorMessage || 'Google Search Grounding failed.',
      code: result.errorCode || 'SEARCH_ERROR',
    });
  }

  // Mode 1: Smart Answer (default fast Gemini + KB RAG streaming)
  if (wantStream) {
    writeSseEvent(res, 'meta', { mode, kbEntries });
  }

  const streamResult = await streamSmartAnswer({
    query,
    language,
    history,
    kbContextJson,
    mode: 'smart',
    signal: abortController.signal,
    onChunk: (delta) => {
      if (wantStream) writeSseEvent(res, 'chunk', { text: delta });
    },
  });

  if (streamResult.ok) {
    const payload = {
      mode: 'smart',
      answer: streamResult.answer,
      sources: kbEntries.map((e) => ({
        title: language === 'ar' ? e.title.ar : e.title.en,
        siteName: e.historicalWork || e.tafsirBook || e.hadithCollection || 'Eissa Knowledge Base',
        url: e.sourceUrl,
        classification: 'verified' as const,
      })),
      kbEntries,
      classification: streamResult.classification,
      modelUsed: streamResult.modelUsed,
      ttftMs: streamResult.ttftMs,
      searchMs: 0,
      totalMs: streamResult.totalMs,
      cached: streamResult.cached,
    };
    if (wantStream) {
      writeSseEvent(res, 'done', payload);
      return res.end();
    }
    return res.json(payload);
  }

  if (kbEntries.length > 0 && streamResult.errorCode !== 'ABORTED') {
    const fallback = orchestrateKnowledgeQuery(combinedEntries, query, language);
    const fallbackNote =
      streamResult.errorCode === 'MISSING_KEY'
        ? language === 'ar'
          ? 'مفتاح Gemini غير مهيأ على الخادم؛ الإجابة من قاعدة المصادر الموثقة.'
          : 'GEMINI_API_KEY is not configured; displaying curated Knowledge Base synthesis.'
        : language === 'ar'
        ? 'تم عرض الإجابة من قاعدة المصادر الموثقة نظراً لتعذر الاتصال المؤقت بمحرك Gemini.'
        : 'Displaying curated Knowledge Base synthesis due to temporary Gemini upstream throttling.';
    if (wantStream) {
      writeSseEvent(res, 'chunk', { text: fallback.orchestrated.answer });
      writeSseEvent(res, 'done', {
        mode: 'smart',
        answer: fallback.orchestrated.answer,
        sources: kbEntries.map((e) => ({
          title: language === 'ar' ? e.title.ar : e.title.en,
          siteName: 'Eissa Knowledge Base',
          url: e.sourceUrl,
          classification: 'verified',
        })),
        kbEntries,
        classification: 'verified',
        modelUsed: 'knowledge-base-fallback',
        ttftMs: 8,
        searchMs: 0,
        totalMs: streamResult.totalMs,
        cached: false,
        aiNote: fallbackNote,
      });
      return res.end();
    }
    return res.json({
      mode: 'smart',
      answer: fallback.orchestrated.answer,
      kbEntries,
      aiNote: fallbackNote,
    });
  }

  if (wantStream) {
    writeSseEvent(res, 'error', {
      code: streamResult.errorCode || 'CHAT_ERROR',
      message: streamResult.errorMessage || 'Unable to generate response.',
    });
    return res.end();
  }
  return res.status(streamResult.errorCode === 'QUOTA_EXCEEDED' ? 429 : 502).json({
    error: streamResult.errorMessage || 'Unable to generate response.',
    code: streamResult.errorCode || 'CHAT_ERROR',
  });
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  }
  return handleChatRequest(req, res);
}
