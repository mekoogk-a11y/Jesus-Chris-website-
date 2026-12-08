import type { Request, Response } from 'express';
import type { SupportedLanguage } from '../src/types/knowledge.ts';
import {
  getAllKnowledgeEntries,
  getAllLibraryBooks,
  getAllResearchPapers,
} from '../src/lib/integrations/localStore.ts';
import { detectQueryLanguage } from '../src/lib/agents/searchScoring.ts';
import {
  getCombinedCuratedEntries,
  searchEissaKnowledge,
} from '../src/services/EissaKnowledgeEngine.ts';
import {
  buildLibraryRagContextForGemini,
  searchLibraryRag,
} from '../src/lib/library/ragRetriever.ts';
import { runGoogleGroundedResearch } from '../src/services/GoogleResearchEngine.ts';
import type { ContextTurnInput } from '../src/services/GeminiService.ts';

const VALID_LANGUAGES = new Set<SupportedLanguage>(['ar', 'en', 'fr', 'es', 'tr', 'ur', 'id']);

export async function handleResearchRequest(req: Request, res: Response) {
  const body = req.body as {
    query?: unknown;
    language?: unknown;
    history?: unknown;
    stream?: unknown;
  };
  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  if (query.length < 2 || query.length > 2000) {
    return res.status(400).json({ error: 'Query must be between 2 and 2000 characters.', code: 'INVALID_QUERY' });
  }

  const language: SupportedLanguage =
    typeof body?.language === 'string' && VALID_LANGUAGES.has(body.language as SupportedLanguage)
      ? (body.language as SupportedLanguage)
      : detectQueryLanguage(query);

  const history: ContextTurnInput[] = Array.isArray(body?.history)
    ? (body.history as ContextTurnInput[])
    : [];

  const [stored, books, papers] = await Promise.all([
    getAllKnowledgeEntries(),
    getAllLibraryBooks(),
    getAllResearchPapers(),
  ]);
  const combined = getCombinedCuratedEntries(stored);
  const kbHits = searchEissaKnowledge(combined, query, 5);
  const { hits: libraryHits, tierSummary } = searchLibraryRag({
    query,
    language,
    books,
    papers,
    limit: 5,
  });
  const kbContextJson = buildLibraryRagContextForGemini(
    libraryHits,
    kbHits.map((h) => h.entry),
    language
  );

  const wantStream = body?.stream === true;
  const abortController = new AbortController();
  req.on('close', () => abortController.abort());

  if (wantStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(
      `event: meta\ndata: ${JSON.stringify({
        mode: 'google_grounded',
        kbEntries: kbHits.map((h) => h.entry),
        libraryHits,
        tierSummary,
      })}\n\n`
    );
  }

  const result = await runGoogleGroundedResearch({
    query,
    language,
    history,
    kbContextJson,
    signal: abortController.signal,
    onChunk: (delta) => {
      if (wantStream && !res.writableEnded) {
        res.write(`event: chunk\ndata: ${JSON.stringify({ text: delta })}\n\n`);
      }
    },
  });

  if (wantStream) {
    if (result.ok) {
      res.write(
        `event: done\ndata: ${JSON.stringify({
          ...result,
          kbEntries: kbHits.map((h) => h.entry),
          libraryHits,
          tierSummary,
        })}\n\n`
      );
    } else {
      res.write(
        `event: error\ndata: ${JSON.stringify({ code: result.errorCode || 'SEARCH_ERROR', message: result.errorMessage || 'Research search failed.' })}\n\n`
      );
    }
    return res.end();
  }

  if (!result.ok) {
    return res.status(result.errorCode === 'QUOTA_EXCEEDED' ? 429 : 502).json({
      error: result.errorMessage || 'Research search failed.',
      code: result.errorCode || 'SEARCH_ERROR',
    });
  }

  return res.json({
    ...result,
    kbEntries: kbHits.map((h) => h.entry),
    libraryHits,
    tierSummary,
  });
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  }
  return handleResearchRequest(req, res);
}
