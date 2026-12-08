import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import type {
  ChatHistoryItem,
  KnowledgeEntry,
  SupportedLanguage,
  UserRole,
} from './src/types/knowledge.ts';
import { ENCYCLOPEDIA_SECTIONS } from './src/lib/knowledge/sections.ts';
import { TIMELINE_EVENTS } from './src/lib/knowledge/timeline.ts';
import { COMPARATIVE_TOPICS } from './src/lib/knowledge/comparative.ts';
import { orchestrateKnowledgeQuery } from './src/lib/agents/orchestrator.ts';
import { runResearchEngine } from './src/lib/agents/researchEngine.ts';
import { normalizeArabicAndText, scoreEntry, tokenizeQuery } from './src/lib/agents/searchScoring.ts';
import { isGeminiConfigured, synthesizeGroundedAnswer } from './src/lib/ai/gemini.ts';
import {
  addBookmark,
  addChatHistory,
  addDonationLocal,
  createUserRecord,
  deleteKnowledgeEntry,
  findUserByEmail,
  findUserById,
  getAllKnowledgeEntries,
  getBookmarksForUser,
  getChatsForUser,
  getDonationsLocal,
  getFeedbackRecords,
  getLocalAppConfig,
  getUsersList,
  hasAdminUser,
  removeBookmark,
  removeChatHistory,
  updateLocalAppConfig,
  updateUserRole,
  upsertKnowledgeEntry,
} from './src/lib/integrations/localStore.ts';
import {
  hashPassword,
  signAuthToken,
  toPublicUser,
  verifyAuthToken,
  verifyBootstrapPasscode,
  verifyPassword,
  type TokenPayload,
} from './src/lib/integrations/auth.ts';
import { verifyFirebaseIdToken } from './src/lib/integrations/firebaseJwt.ts';
import { collectAllIntegrationStatuses, verifyLiveIntegrations } from './src/lib/integrations/services.ts';
import { ensurePostgresSchema } from './src/lib/integrations/postgres.ts';
import {
  ALLOWED_GEMINI_MODELS,
  getRuntimeGeminiConfig,
  updateRuntimeGeminiConfig,
} from './src/services/GeminiService.ts';
import { getTelemetrySnapshot } from './src/services/TelemetryService.ts';
import { handleChatRequest } from './api/chat.ts';
import { handleResearchRequest } from './api/research.ts';
import { handleSpeechRequest } from './api/speech.ts';
import { handleFeedbackRequest } from './api/feedback.ts';
import {
  handlePromoTranscodeRequest,
  handlePromoVoiceoverRequest,
} from './api/promo-video.ts';
import { registerLibraryRoutes } from './api/library.ts';

const VALID_LANGUAGES = new Set<SupportedLanguage>(['ar', 'en', 'fr', 'es', 'tr', 'ur', 'id']);
const VALID_EVIDENCE_TYPES = new Set(['quran', 'tafsir', 'hadith', 'history', 'paul', 'comparative']);
const BOOTSTRAPPED_ADMIN_EMAIL = 'mekoogk@gmail.com';

interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const current = rateBuckets.get(key);
    if (!current || current.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (current.count >= maxRequests) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before sending another request.',
        code: 'RATE_LIMITED',
      });
    }
    current.count += 1;
    return next();
  };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
  }
  const token = header.slice('Bearer '.length).trim();

  // 1. Check local HMAC session token
  const hmacPayload = verifyAuthToken(token);
  if (hmacPayload) {
    req.auth = hmacPayload;
    return next();
  }

  // 2. Check Firebase Google Auth ID Token
  const fbPayload = await verifyFirebaseIdToken(token);
  if (fbPayload) {
    const existing = await findUserByEmail(fbPayload.email);
    const role: UserRole =
      fbPayload.emailVerified && fbPayload.email === BOOTSTRAPPED_ADMIN_EMAIL
        ? 'admin'
        : existing?.role || 'user';
    req.auth = {
      sub: fbPayload.uid,
      email: fbPayload.email,
      role,
      exp: Date.now() + 3600_000,
    };
    return next();
  }

  return res.status(401).json({ error: 'Invalid or expired session token.', code: 'INVALID_TOKEN' });
}

function requireRole(roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return res.status(401).json({ error: 'Authentication required.', code: 'UNAUTHORIZED' });
    }
    if (!roles.includes(req.auth.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this operation.', code: 'FORBIDDEN' });
    }
    return next();
  };
}

function sanitizeHttpUrl(urlStr: unknown): string {
  if (typeof urlStr !== 'string' || !urlStr.trim()) return 'https://quran.com';
  try {
    const parsed = new URL(urlStr.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return 'https://quran.com';
}

export async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && req.path.startsWith('/api')) {
      return res.status(400).json({ error: 'Invalid JSON request payload.', code: 'BAD_JSON' });
    }
    return next(err);
  });

  // Sync runtime Gemini config from local persistence at boot
  const savedCfg = await getLocalAppConfig();
  updateRuntimeGeminiConfig({
    model: savedCfg.geminiModel,
    thinkingLevel: savedCfg.thinkingLevel,
  });

  // Register Islamic Library A-G, Book Reader, Research Center & Dynamic Sitemap
  registerLibraryRoutes(app, { requireAuth, requireRole });

  // Public health & safe integration summary
  app.get('/api/health', async (_req: Request, res: Response) => {
    const integrations = await collectAllIntegrationStatuses();
    res.json({
      ok: true,
      service: 'موقع المسيح عليه السلام — Al-Masih (AS)',
      integrations: integrations.map((i) => ({
        id: i.id,
        name: i.name,
        status: i.status,
        configured: i.configured,
        connected: i.connected,
      })),
    });
  });

  // Public non-secret App Settings (Ticker & active model alias)
  app.get('/api/app-config', async (_req: Request, res: Response) => {
    const cfg = await getLocalAppConfig();
    const runtime = getRuntimeGeminiConfig();
    res.json({
      config: {
        ...cfg,
        geminiModel: runtime.model,
        thinkingLevel: runtime.thinkingLevel,
      },
      allowedModels: ALLOWED_GEMINI_MODELS,
    });
  });

  // Primary Eissa AI Streaming Chat, Google Grounded Search, Speech & Feedback routes
  app.post('/api/chat', rateLimit('eissa_chat', 30, 60_000), handleChatRequest);
  app.post('/api/research', rateLimit('eissa_research', 20, 60_000), handleResearchRequest);
  app.post('/api/speech', rateLimit('eissa_speech', 25, 60_000), handleSpeechRequest);
  app.post('/api/feedback', rateLimit('eissa_feedback', 25, 60_000), handleFeedbackRequest);
  app.post('/api/promo-video/voiceover', rateLimit('eissa_promo_tts', 20, 60_000), handlePromoVoiceoverRequest);
  app.post(
    '/api/promo-video/transcode',
    rateLimit('eissa_promo_transcode', 10, 60_000),
    express.raw({ type: ['video/webm', 'application/octet-stream'], limit: '35mb' }),
    handlePromoTranscodeRequest
  );

  app.post('/api/donations', rateLimit('eissa_donations', 15, 60_000), async (req: Request, res: Response) => {
    const body = req.body as { donorName?: unknown; referenceNote?: unknown; userId?: unknown };
    const donorName = typeof body?.donorName === 'string' ? body.donorName.trim().slice(0, 120) : '';
    if (!donorName) {
      return res.status(400).json({ error: 'Donor name is required.', code: 'INVALID_INPUT' });
    }
    const saved = await addDonationLocal({
      id: `don-${crypto.randomUUID().slice(0, 12)}`,
      userId: typeof body?.userId === 'string' && body.userId.trim() ? body.userId.trim().slice(0, 128) : 'guest',
      donorName,
      bankName: 'بنك الخرطوم — Bank of Khartoum',
      accountNumber: '2813955',
      referenceNote:
        typeof body?.referenceNote === 'string' ? body.referenceNote.trim().slice(0, 400) : undefined,
      status: 'declared',
      createdAt: new Date().toISOString(),
    });
    return res.status(201).json({ donation: saved });
  });

  // Knowledge Base query endpoint
  app.get('/api/knowledge', async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : '';
      const sectionFilter = typeof req.query.section === 'string' ? req.query.section.trim() : '';

      let entries = await getAllKnowledgeEntries();
      if (typeFilter && VALID_EVIDENCE_TYPES.has(typeFilter)) {
        entries = entries.filter((e) => e.evidenceType === typeFilter);
      }
      if (sectionFilter) {
        entries = entries.filter((e) => e.sectionSlug === sectionFilter);
      }
      if (q) {
        const tokens = tokenizeQuery(q);
        const normQ = normalizeArabicAndText(q);
        entries = entries
          .map((e) => ({
            entry: e,
            score:
              scoreEntry(e, tokens) +
              (normalizeArabicAndText(JSON.stringify(e)).includes(normQ) ? 5 : 0),
          }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .map((x) => x.entry);
      }

      res.json({
        sections: ENCYCLOPEDIA_SECTIONS,
        entries,
        timeline: TIMELINE_EVENTS,
        comparative: COMPARATIVE_TOPICS,
      });
    } catch {
      res.status(500).json({ error: 'Failed to load knowledge repository.', code: 'KNOWLEDGE_ERROR' });
    }
  });

  // Legacy Multi-Agent Orchestrator Endpoint (preserved for encyclopedia/comparative workflows)
  app.post('/api/ai/chat', rateLimit('ai_chat', 25, 60_000), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as { query?: unknown; language?: unknown };
      const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';
      if (rawQuery.length < 2 || rawQuery.length > 1200) {
        return res.status(400).json({
          error: 'Query must be between 2 and 1200 characters.',
          code: 'INVALID_QUERY',
        });
      }

      const requestedLang =
        typeof body?.language === 'string' && VALID_LANGUAGES.has(body.language as SupportedLanguage)
          ? (body.language as SupportedLanguage)
          : undefined;

      const entries = await getAllKnowledgeEntries();
      const { orchestrated, groundedContextPrompt } = orchestrateKnowledgeQuery(
        entries,
        rawQuery,
        requestedLang
      );

      if (!orchestrated.insufficientEvidence && isGeminiConfigured()) {
        const geminiRes = await synthesizeGroundedAnswer({
          query: rawQuery,
          language: orchestrated.detectedLanguage,
          groundedContextPrompt,
        });
        if (geminiRes.ok && geminiRes.text) {
          orchestrated.synthesisMode = 'gemini_grounded';
          orchestrated.answer = geminiRes.text;
          orchestrated.aiNote = `Synthesized with ${geminiRes.model} grounded in retrieved Knowledge Base citations.`;
        } else {
          orchestrated.aiNote = geminiRes.errorMessage || 'Using verified Knowledge Base synthesis.';
        }
      } else if (!orchestrated.insufficientEvidence && !isGeminiConfigured()) {
        orchestrated.aiNote =
          'GEMINI_API_KEY is not configured on the server; displaying deterministic Knowledge Engine synthesis.';
      }

      return res.json(orchestrated);
    } catch {
      return res.status(500).json({
        error: 'Unable to process knowledge query.',
        code: 'CHAT_ERROR',
      });
    }
  });

  app.post('/api/research/report', rateLimit('research', 20, 60_000), async (req: Request, res: Response) => {
    try {
      const body = req.body as { topic?: unknown; language?: unknown };
      const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
      if (topic.length < 2 || topic.length > 300) {
        return res.status(400).json({ error: 'Topic must be between 2 and 300 characters.', code: 'INVALID_TOPIC' });
      }
      const language: SupportedLanguage =
        typeof body?.language === 'string' && VALID_LANGUAGES.has(body.language as SupportedLanguage)
          ? (body.language as SupportedLanguage)
          : 'ar';

      const entries = await getAllKnowledgeEntries();
      const report = runResearchEngine(entries, topic, language);
      return res.json(report);
    } catch {
      return res.status(500).json({ error: 'Failed to generate research report.', code: 'REPORT_ERROR' });
    }
  });

  // =========================================================================
  // AUTHENTICATION & USER ACCOUNT ROUTES
  // =========================================================================
  app.get('/api/auth/bootstrap-status', async (_req: Request, res: Response) => {
    const passcodeRequired = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim());
    res.json({
      adminExists: await hasAdminUser(),
      requiresPasscode: passcodeRequired,
    });
  });

  app.post('/api/auth/bootstrap-admin', rateLimit('auth', 10, 60_000), async (req: Request, res: Response) => {
    if (await hasAdminUser()) {
      return res.status(409).json({
        error: 'Initial administrator account has already been claimed.',
        code: 'ADMIN_ALREADY_EXISTS',
      });
    }

    const body = req.body as { name?: unknown; email?: unknown; password?: unknown; passcode?: unknown };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const passcode = typeof body?.passcode === 'string' ? body.passcode : undefined;

    const passCheck = verifyBootstrapPasscode(passcode);
    if (!passCheck.allowed) {
      return res.status(403).json({
        error: 'Invalid ADMIN_BOOTSTRAP_PASSCODE.',
        code: 'INVALID_PASSCODE',
      });
    }

    if (name.length < 2 || !email.includes('@') || password.length < 8) {
      return res.status(400).json({
        error: 'Valid name, email, and password (min 8 chars) are required.',
        code: 'INVALID_INPUT',
      });
    }

    if (await findUserByEmail(email)) {
      return res.status(409).json({ error: 'Email is already registered.', code: 'EMAIL_EXISTS' });
    }

    const user = await createUserRecord({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'admin',
      createdAt: new Date().toISOString(),
    });

    const token = signAuthToken(user);
    return res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/register', rateLimit('auth', 15, 60_000), async (req: Request, res: Response) => {
    const body = req.body as { name?: unknown; email?: unknown; password?: unknown; accountType?: unknown };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const requestedRole: UserRole = body?.accountType === 'researcher' ? 'researcher' : 'user';

    if (name.length < 2 || !email.includes('@') || password.length < 8) {
      return res.status(400).json({
        error: 'Valid name, email, and password (min 8 chars) are required.',
        code: 'INVALID_INPUT',
      });
    }

    if (await findUserByEmail(email)) {
      return res.status(409).json({ error: 'Email is already registered.', code: 'EMAIL_EXISTS' });
    }

    const user = await createUserRecord({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      role: requestedRole,
      createdAt: new Date().toISOString(),
    });

    const token = signAuthToken(user);
    return res.status(201).json({ token, user: toPublicUser(user) });
  });

  app.post('/api/auth/login', rateLimit('auth', 15, 60_000), async (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.', code: 'INVALID_CREDENTIALS' });
    }

    const token = signAuthToken(user);
    return res.json({ token, user: toPublicUser(user) });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = await findUserById(req.auth!.sub);
    if (!user) {
      return res.json({
        user: {
          id: req.auth!.sub,
          name: req.auth!.email.split('@')[0] || 'User',
          email: req.auth!.email,
          role: req.auth!.role,
          createdAt: new Date().toISOString(),
        },
      });
    }
    return res.json({ user: toPublicUser(user) });
  });

  // =========================================================================
  // USER BOOKMARKS & CHAT HISTORY (Authenticated)
  // =========================================================================
  app.get('/api/user/bookmarks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    res.json({ bookmarks: await getBookmarksForUser(req.auth!.sub) });
  });

  app.post('/api/user/bookmarks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { entryId?: unknown; note?: unknown };
    const entryId = typeof body?.entryId === 'string' ? body.entryId.trim() : '';
    if (!entryId) {
      return res.status(400).json({ error: 'entryId is required.', code: 'INVALID_INPUT' });
    }
    const bookmark = await addBookmark({
      id: crypto.randomUUID(),
      userId: req.auth!.sub,
      entryId,
      note: typeof body?.note === 'string' ? body.note.slice(0, 500) : undefined,
      createdAt: new Date().toISOString(),
    });
    return res.status(201).json({ bookmark });
  });

  app.delete('/api/user/bookmarks/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const removed = await removeBookmark(req.auth!.sub, id);
    res.json({ ok: removed });
  });

  app.get('/api/user/chats', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    res.json({ chats: await getChatsForUser(req.auth!.sub) });
  });

  app.post('/api/user/chats', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { query?: unknown; language?: unknown; response?: unknown };
    if (typeof body?.query !== 'string' || !body?.response || typeof body.response !== 'object') {
      return res.status(400).json({ error: 'Valid chat payload required.', code: 'INVALID_INPUT' });
    }
    const language: SupportedLanguage =
      typeof body?.language === 'string' && VALID_LANGUAGES.has(body.language as SupportedLanguage)
        ? (body.language as SupportedLanguage)
        : 'ar';

    const chat = await addChatHistory({
      id: crypto.randomUUID(),
      userId: req.auth!.sub,
      query: body.query.slice(0, 1200),
      language,
      response: body.response as ChatHistoryItem['response'],
      createdAt: new Date().toISOString(),
    });
    return res.status(201).json({ chat });
  });

  app.delete('/api/user/chats/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const removed = await removeChatHistory(req.auth!.sub, id);
    res.json({ ok: removed });
  });

  // =========================================================================
  // ADMIN TELEMETRY, SETTINGS & EXTERNAL INTEGRATIONS DIAGNOSTICS
  // =========================================================================
  app.get(
    '/api/admin/telemetry',
    requireAuth,
    requireRole(['admin']),
    async (_req: AuthenticatedRequest, res: Response) => {
      const runtime = getRuntimeGeminiConfig();
      const [feedbacks, donations, users, entries] = await Promise.all([
        getFeedbackRecords(),
        getDonationsLocal(),
        getUsersList(),
        getAllKnowledgeEntries(),
      ]);
      res.json({
        telemetry: getTelemetrySnapshot(runtime.model, runtime.thinkingLevel),
        localCounts: {
          users: users.length,
          knowledgeEntries: entries.length,
          feedbacks: feedbacks.length,
          donations: donations.length,
        },
        feedbacks: feedbacks.slice(0, 20),
        donations: donations.slice(0, 20),
      });
    }
  );

  app.patch(
    '/api/admin/app-config',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        tickerTextAr?: unknown;
        tickerTextEn?: unknown;
        tickerEnabled?: unknown;
        geminiModel?: unknown;
        thinkingLevel?: unknown;
      };

      const runtime = updateRuntimeGeminiConfig({
        model: typeof body?.geminiModel === 'string' ? body.geminiModel : undefined,
        thinkingLevel: typeof body?.thinkingLevel === 'string' ? body.thinkingLevel : undefined,
      });

      const updated = await updateLocalAppConfig({
        ...(typeof body?.tickerTextAr === 'string' && body.tickerTextAr.trim()
          ? { tickerTextAr: body.tickerTextAr.trim().slice(0, 200) }
          : {}),
        ...(typeof body?.tickerTextEn === 'string' && body.tickerTextEn.trim()
          ? { tickerTextEn: body.tickerTextEn.trim().slice(0, 200) }
          : {}),
        ...(typeof body?.tickerEnabled === 'boolean' ? { tickerEnabled: body.tickerEnabled } : {}),
        geminiModel: runtime.model,
        thinkingLevel: runtime.thinkingLevel,
      });

      return res.json({ config: updated, allowedModels: ALLOWED_GEMINI_MODELS });
    }
  );

  app.get(
    '/api/admin/integrations',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    async (_req: AuthenticatedRequest, res: Response) => {
      const integrations = await collectAllIntegrationStatuses();
      res.json({ integrations });
    }
  );

  app.post(
    '/api/admin/integrations/verify',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    rateLimit('admin_verify', 12, 60_000),
    async (_req: AuthenticatedRequest, res: Response) => {
      const integrations = await verifyLiveIntegrations();
      res.json({ integrations, verifiedAt: new Date().toISOString() });
    }
  );

  app.post(
    '/api/admin/postgres/init',
    requireAuth,
    requireRole(['admin']),
    async (_req: AuthenticatedRequest, res: Response) => {
      const ok = await ensurePostgresSchema();
      if (!ok) {
        return res.status(400).json({
          error: 'PostgreSQL is not configured or unreachable via DATABASE_URL.',
          code: 'PG_UNAVAILABLE',
        });
      }
      return res.json({ ok: true, message: 'PostgreSQL tables verified/initialized.' });
    }
  );

  app.post(
    '/api/admin/knowledge',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    rateLimit('admin_write', 30, 60_000),
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as Partial<KnowledgeEntry>;
      if (
        !body?.title?.ar ||
        !body?.summary?.ar ||
        !body?.evidenceType ||
        !VALID_EVIDENCE_TYPES.has(body.evidenceType) ||
        !body?.sectionSlug
      ) {
        return res.status(400).json({
          error: 'Required fields: title.ar, summary.ar, evidenceType, sectionSlug.',
          code: 'INVALID_ENTRY',
        });
      }

      const entry: KnowledgeEntry = {
        id: body.id && typeof body.id === 'string' ? body.id.trim() : `custom-${crypto.randomUUID().slice(0, 8)}`,
        sectionSlug: body.sectionSlug.trim(),
        evidenceType: body.evidenceType,
        title: {
          ar: body.title.ar.trim(),
          en: (body.title.en || body.title.ar).trim(),
        },
        arabicOriginal: body.arabicOriginal?.trim() || undefined,
        surahName: body.surahName?.trim() || undefined,
        ayahNumber: body.ayahNumber?.trim() || undefined,
        tafsirBook: body.tafsirBook?.trim() || undefined,
        mufassir: body.mufassir?.trim() || undefined,
        hadithCollection: body.hadithCollection?.trim() || undefined,
        hadithNumber: body.hadithNumber?.trim() || undefined,
        hadithGrade: body.hadithGrade?.trim() || undefined,
        historicalAuthor: body.historicalAuthor?.trim() || undefined,
        historicalWork: body.historicalWork?.trim() || undefined,
        summary: {
          ar: body.summary.ar.trim(),
          en: (body.summary.en || body.summary.ar).trim(),
        },
        verificationGrade: body.verificationGrade || 'historical_primary',
        sourceUrl: sanitizeHttpUrl(body.sourceUrl),
        updatedAt: new Date().toISOString().slice(0, 10),
        keywords: Array.isArray(body.keywords) ? body.keywords.map((k) => String(k).trim()).filter(Boolean) : [],
      };

      const saved = await upsertKnowledgeEntry(entry);
      return res.status(201).json({ entry: saved });
    }
  );

  app.put(
    '/api/admin/knowledge/:id',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    rateLimit('admin_write', 30, 60_000),
    async (req: AuthenticatedRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const body = req.body as Partial<KnowledgeEntry>;
      const existingList = await getAllKnowledgeEntries();
      const existing = existingList.find((e) => e.id === id);
      if (!existing) {
        return res.status(404).json({ error: 'Knowledge entry not found.', code: 'NOT_FOUND' });
      }
      if (
        !body?.title?.ar ||
        !body?.summary?.ar ||
        !body?.evidenceType ||
        !VALID_EVIDENCE_TYPES.has(body.evidenceType) ||
        !body?.sectionSlug
      ) {
        return res.status(400).json({
          error: 'Required fields: title.ar, summary.ar, evidenceType, sectionSlug.',
          code: 'INVALID_ENTRY',
        });
      }

      const updated: KnowledgeEntry = {
        ...existing,
        sectionSlug: body.sectionSlug.trim(),
        evidenceType: body.evidenceType,
        title: {
          ...existing.title,
          ar: body.title.ar.trim(),
          en: (body.title.en || body.title.ar).trim(),
        },
        arabicOriginal: body.arabicOriginal !== undefined ? body.arabicOriginal.trim() || undefined : existing.arabicOriginal,
        summary: {
          ...existing.summary,
          ar: body.summary.ar.trim(),
          en: (body.summary.en || body.summary.ar).trim(),
        },
        sourceUrl: body.sourceUrl ? sanitizeHttpUrl(body.sourceUrl) : existing.sourceUrl,
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      const saved = await upsertKnowledgeEntry(updated);
      return res.json({ entry: saved });
    }
  );

  app.delete(
    '/api/admin/knowledge/:id',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await deleteKnowledgeEntry(id);
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireRole(['admin']),
    async (_req: AuthenticatedRequest, res: Response) => {
      const list = await getUsersList();
      res.json({ users: list.map(toPublicUser) });
    }
  );

  app.patch(
    '/api/admin/users/:id/role',
    requireAuth,
    requireRole(['admin']),
    async (req: AuthenticatedRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const role = (req.body as { role?: unknown })?.role;
      if (
        role !== 'admin' &&
        role !== 'editor' &&
        role !== 'researcher' &&
        role !== 'reader' &&
        role !== 'user'
      ) {
        return res.status(400).json({ error: 'Invalid role specified.', code: 'INVALID_ROLE' });
      }
      const updated = await updateUserRole(id, role);
      if (!updated) {
        return res.status(404).json({ error: 'User not found.', code: 'NOT_FOUND' });
      }
      return res.json({ user: toPublicUser(updated) });
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectExecution) {
  const port = Number(process.env.PORT) || 3000;
  createApp()
    .then((app) => {
      app.listen(port, '0.0.0.0', () => {
        console.log(`Al-Masih (AS) Website server running on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
