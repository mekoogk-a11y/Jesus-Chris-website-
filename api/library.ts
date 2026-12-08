import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { SupportedLanguage, UserRole } from '../src/types/knowledge.ts';
import type {
  AuthorProfile,
  CopyrightStatus,
  EpistemologyTier,
  LibraryBook,
  LibraryCategoryId,
  ReaderState,
  ResearchPaper,
  ResearchReviewStatus,
} from '../src/types/library.ts';
import { LIBRARY_CATEGORIES } from '../src/lib/library/booksData.ts';
import {
  addBookComment,
  deleteBookComment,
  deleteLibraryBook,
  deleteResearchPaper,
  getAllAuthorProfiles,
  getAllLibraryBooks,
  getAllResearchPapers,
  getBookComments,
  getReaderState,
  incrementBookReadCount,
  saveReaderState,
  updateBookCommentStatus,
  updateResearchPaperReview,
  upsertAuthorProfile,
  upsertLibraryBook,
  upsertResearchPaper,
} from '../src/lib/integrations/localStore.ts';
import {
  generateSitemapXml,
  searchLibraryRag,
} from '../src/lib/library/ragRetriever.ts';
import type { TokenPayload } from '../src/lib/integrations/auth.ts';

export interface LibraryAuthRequest extends Request {
  auth?: TokenPayload;
}

interface RegisterLibraryDeps {
  requireAuth: (req: LibraryAuthRequest, res: Response, next: NextFunction) => unknown;
  requireRole: (roles: UserRole[]) => (req: LibraryAuthRequest, res: Response, next: NextFunction) => unknown;
}

const VALID_CATEGORIES = new Set<LibraryCategoryId>(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
const VALID_TIERS = new Set<EpistemologyTier>([
  'primary_sources',
  'commentaries',
  'modern_studies',
  'unrefereed_research',
  'user_contributions',
]);
const VALID_COPYRIGHT = new Set<CopyrightStatus>([
  'public_domain_open',
  'licensed_read_only',
  'copyrighted_restricted',
]);

function buildBookTextDossier(book: LibraryBook): string {
  const lines: string[] = [
    '============================================================',
    `موقع المسيح عليه السلام — المكتبة الإسلامية للردود والبحوث`,
    `Title: ${book.title.ar} | ${book.title.en}`,
    `Author: ${book.authorName.ar} (${book.authorName.en})`,
    `Edition: ${book.editionInfo.ar}`,
    `Editor: ${book.editorName.ar}`,
    `Publisher: ${book.publisher.ar}`,
    `Copyright Policy: ${book.copyrightNotice.ar}`,
    '============================================================',
    '',
  ];

  for (const page of book.pages) {
    lines.push(`--- المجلد ${page.volumeNumber} · صفحة ${page.pageNumber} : ${page.chapterTitle.ar} ---`);
    lines.push(page.arabicText);
    lines.push('');
    lines.push(`[English Reference — Vol. ${page.volumeNumber}, Page ${page.pageNumber}]`);
    lines.push(page.englishText);
    if (page.footnotes && page.footnotes.length > 0) {
      lines.push(`المصادر / Footnotes: ${page.footnotes.join(' | ')}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function registerLibraryRoutes(app: Express, deps: RegisterLibraryDeps): void {
  const { requireAuth, requireRole } = deps;

  // Dynamic XML Sitemap for Books, Approved Research & Core Sections
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const [books, papers] = await Promise.all([
        getAllLibraryBooks(),
        getAllResearchPapers(),
      ]);
      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      const host = req.headers.host || 'localhost:3000';
      const baseUrl = process.env.APP_URL?.startsWith('http')
        ? process.env.APP_URL
        : `${proto}://${host}`;

      const xml = generateSitemapXml(baseUrl, books, papers);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(xml);
    } catch {
      return res.status(500).type('text/plain').send('Unable to generate sitemap.');
    }
  });

  // Public Library Overview: Categories A-G, Books (sorted by reads), Authors, Approved Research
  app.get('/api/library/overview', async (_req: Request, res: Response) => {
    try {
      const [books, authors, papers] = await Promise.all([
        getAllLibraryBooks(),
        getAllAuthorProfiles(),
        getAllResearchPapers(),
      ]);
      const approvedPapers = papers.filter((p) => p.reviewStatus === 'approved');
      const mostRead = [...books].sort((a, b) => b.readCount - a.readCount).slice(0, 6);

      res.setHeader('Cache-Control', 'public, max-age=120');
      return res.json({
        categories: LIBRARY_CATEGORIES,
        books,
        authors,
        mostRead,
        latestResearch: approvedPapers.slice(0, 8),
      });
    } catch {
      return res.status(500).json({ error: 'Failed to load library overview.', code: 'LIBRARY_ERROR' });
    }
  });

  // Full-text Library Search across Books, Pages & Approved Papers
  app.get('/api/library/search', async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const tier = typeof req.query.tier === 'string' ? req.query.tier.trim() : '';
      const lang: SupportedLanguage = req.query.lang === 'en' ? 'en' : 'ar';

      const [allBooks, allPapers] = await Promise.all([
        getAllLibraryBooks(),
        getAllResearchPapers(),
      ]);

      let books = allBooks;
      if (category && VALID_CATEGORIES.has(category as LibraryCategoryId)) {
        books = books.filter((b) => b.categoryId === category);
      }
      if (tier && VALID_TIERS.has(tier as EpistemologyTier)) {
        books = books.filter((b) => b.epistemologyTier === tier);
      }

      if (!q) {
        return res.json({ books, hits: [], tierSummary: {} });
      }

      const { hits, tierSummary } = searchLibraryRag({
        query: q,
        language: lang,
        books,
        papers: allPapers.filter((p) => p.reviewStatus === 'approved'),
        limit: 12,
      });

      const matchedBookIds = new Set(hits.map((h) => h.bookId));
      const matchedBooks = books.filter(
        (b) =>
          matchedBookIds.has(b.id) ||
          b.title.ar.includes(q) ||
          b.title.en.toLowerCase().includes(q.toLowerCase()) ||
          b.authorName.ar.includes(q)
      );

      return res.json({ books: matchedBooks, hits, tierSummary });
    } catch {
      return res.status(500).json({ error: 'Search failed.', code: 'LIBRARY_SEARCH_ERROR' });
    }
  });

  // Single Book Details by Slug or ID
  app.get('/api/library/books/:slug', async (req: Request, res: Response) => {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const [books, authors, comments] = await Promise.all([
      getAllLibraryBooks(),
      getAllAuthorProfiles(),
      getBookComments(),
    ]);
    const book = books.find((b) => b.slug === slug || b.id === slug);
    if (!book) {
      return res.status(404).json({ error: 'Book not found.', code: 'BOOK_NOT_FOUND' });
    }
    const author = authors.find((a) => a.id === book.authorId) || null;
    const publishedComments = comments.filter((c) => c.bookId === book.id && c.status === 'published');
    return res.json({ book, author, comments: publishedComments });
  });

  // Increment read count when opening Book Reader
  app.post('/api/library/books/:slug/view', async (req: Request, res: Response) => {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const books = await getAllLibraryBooks();
    const book = books.find((b) => b.slug === slug || b.id === slug);
    if (!book) {
      return res.status(404).json({ error: 'Book not found.', code: 'BOOK_NOT_FOUND' });
    }
    await incrementBookReadCount(book.id);
    return res.json({ ok: true, readCount: book.readCount + 1 });
  });

  // Conditional Download Endpoint (STRICT COPYRIGHT PROTECTION: HTTP 403 when disallowed)
  app.get('/api/library/books/:slug/download', async (req: Request, res: Response) => {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const books = await getAllLibraryBooks();
    const book = books.find((b) => b.slug === slug || b.id === slug);
    if (!book) {
      return res.status(404).json({ error: 'Book not found.', code: 'BOOK_NOT_FOUND' });
    }
    if (!book.downloadAllowed || book.copyrightStatus !== 'public_domain_open') {
      return res.status(403).json({
        error:
          'Download is prohibited by copyright or licensing terms. Please read inside the protected digital reader.',
        code: 'COPYRIGHT_RESTRICTED',
      });
    }

    const content = buildBookTextDossier(book);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${book.slug}.txt"`);
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.send(content);
  });

  // Book Comments
  app.get('/api/library/comments', async (req: Request, res: Response) => {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : '';
    const list = await getBookComments(bookId || undefined);
    return res.json({ comments: list.filter((c) => c.status === 'published') });
  });

  app.post('/api/library/comments', requireAuth, async (req: LibraryAuthRequest, res: Response) => {
    const body = req.body as { bookId?: unknown; authorName?: unknown; content?: unknown };
    const bookId = typeof body?.bookId === 'string' ? body.bookId.trim() : '';
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const authorName =
      typeof body?.authorName === 'string' && body.authorName.trim()
        ? body.authorName.trim().slice(0, 80)
        : req.auth!.email.split('@')[0] || 'Reader';

    if (!bookId || content.length < 3 || content.length > 1500) {
      return res.status(400).json({
        error: 'Valid bookId and comment content (3–1500 chars) required.',
        code: 'INVALID_COMMENT',
      });
    }

    const saved = await addBookComment({
      id: `cmt-${crypto.randomUUID().slice(0, 10)}`,
      bookId,
      userId: req.auth!.sub,
      authorName,
      content,
      status: 'published',
      createdAt: new Date().toISOString(),
    });
    return res.status(201).json({ comment: saved });
  });

  // Reader State Sync (Bookmarks, Notes, Last Page, Zoom, Theme)
  app.get('/api/reader/state/:bookId', requireAuth, async (req: LibraryAuthRequest, res: Response) => {
    const bookId = Array.isArray(req.params.bookId) ? req.params.bookId[0] : req.params.bookId;
    const state = await getReaderState(req.auth!.sub, bookId);
    return res.json({ state });
  });

  app.put('/api/reader/state/:bookId', requireAuth, async (req: LibraryAuthRequest, res: Response) => {
    const bookId = Array.isArray(req.params.bookId) ? req.params.bookId[0] : req.params.bookId;
    const body = req.body as Partial<ReaderState>;
    const saved = await saveReaderState(req.auth!.sub, {
      bookId,
      lastPage: typeof body.lastPage === 'number' && body.lastPage >= 1 ? body.lastPage : 1,
      lastVolume: typeof body.lastVolume === 'number' && body.lastVolume >= 1 ? body.lastVolume : 1,
      zoomPercent:
        typeof body.zoomPercent === 'number'
          ? Math.min(175, Math.max(75, body.zoomPercent))
          : 100,
      readerTheme:
        body.readerTheme === 'sepia' || body.readerTheme === 'night' ? body.readerTheme : 'day',
      bookmarks: Array.isArray(body.bookmarks) ? body.bookmarks.slice(0, 100) : [],
      notes: Array.isArray(body.notes) ? body.notes.slice(0, 100) : [],
      updatedAt: new Date().toISOString(),
    });
    return res.json({ state: saved });
  });

  // =========================================================================
  // ACADEMIC RESEARCH CENTER & PEER REVIEW WORKFLOW
  // =========================================================================
  app.get('/api/research/papers', async (req: LibraryAuthRequest, res: Response) => {
    const papers = await getAllResearchPapers();
    const includeAll = req.query.includeAll === '1';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let filtered = includeAll
      ? papers
      : papers.filter((p) => p.reviewStatus === 'approved');

    if (category && VALID_CATEGORIES.has(category as LibraryCategoryId)) {
      filtered = filtered.filter((p) => p.categoryId === category);
    }

    return res.json({ papers: filtered });
  });

  app.post(
    '/api/research/papers',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    async (req: LibraryAuthRequest, res: Response) => {
      const body = req.body as {
        titleAr?: unknown;
        titleEn?: unknown;
        researcherName?: unknown;
        researcherAffiliation?: unknown;
        abstractAr?: unknown;
        abstractEn?: unknown;
        bodyAr?: unknown;
        bodyEn?: unknown;
        keywords?: unknown;
        references?: unknown;
        categoryId?: unknown;
      };

      const titleAr = typeof body?.titleAr === 'string' ? body.titleAr.trim() : '';
      const researcherName =
        typeof body?.researcherName === 'string' ? body.researcherName.trim() : '';
      const abstractAr = typeof body?.abstractAr === 'string' ? body.abstractAr.trim() : '';
      const bodyAr = typeof body?.bodyAr === 'string' ? body.bodyAr.trim() : abstractAr;
      const categoryId: LibraryCategoryId =
        typeof body?.categoryId === 'string' && VALID_CATEGORIES.has(body.categoryId as LibraryCategoryId)
          ? (body.categoryId as LibraryCategoryId)
          : 'F';

      if (titleAr.length < 4 || researcherName.length < 2 || abstractAr.length < 15) {
        return res.status(400).json({
          error: 'Valid titleAr, researcherName, and abstractAr (min 15 chars) are required.',
          code: 'INVALID_RESEARCH_PAPER',
        });
      }

      const id = `paper-${crypto.randomUUID().slice(0, 10)}`;
      const slug = `${id}-${titleAr
        .slice(0, 24)
        .replace(/[^\u0600-\u06FFa-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;

      const now = new Date().toISOString();
      const paper: ResearchPaper = {
        id,
        slug: slug || id,
        title: {
          ar: titleAr,
          en: typeof body?.titleEn === 'string' && body.titleEn.trim() ? body.titleEn.trim() : titleAr,
        },
        researcherName,
        researcherAffiliation:
          typeof body?.researcherAffiliation === 'string' ? body.researcherAffiliation.trim() : undefined,
        submittedByUserId: req.auth!.sub,
        abstract: {
          ar: abstractAr,
          en:
            typeof body?.abstractEn === 'string' && body.abstractEn.trim()
              ? body.abstractEn.trim()
              : abstractAr,
        },
        body: {
          ar: bodyAr,
          en:
            typeof body?.bodyEn === 'string' && body.bodyEn.trim() ? body.bodyEn.trim() : bodyAr,
        },
        keywords: Array.isArray(body?.keywords)
          ? body.keywords.map((k) => String(k).trim()).filter(Boolean)
          : typeof body?.keywords === 'string'
          ? body.keywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean)
          : [],
        references: Array.isArray(body?.references)
          ? body.references.map((r) => String(r).trim()).filter(Boolean)
          : typeof body?.references === 'string'
          ? body.references
              .split('\n')
              .map((r) => r.trim())
              .filter(Boolean)
          : [],
        categoryId,
        epistemologyTier: 'unrefereed_research',
        reviewStatus: 'pending_review',
        publishedDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      };

      const saved = await upsertResearchPaper(paper);
      return res.status(201).json({ paper: saved });
    }
  );

  app.patch(
    '/api/research/papers/:id/review',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (req: LibraryAuthRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const body = req.body as { reviewStatus?: unknown; reviewerNotes?: unknown };
      const status = body?.reviewStatus as ResearchReviewStatus;
      if (
        status !== 'pending_review' &&
        status !== 'under_review' &&
        status !== 'approved' &&
        status !== 'rejected'
      ) {
        return res.status(400).json({ error: 'Invalid reviewStatus.', code: 'INVALID_REVIEW_STATUS' });
      }
      const updated = await updateResearchPaperReview(id, {
        reviewStatus: status,
        reviewerNotes: typeof body?.reviewerNotes === 'string' ? body.reviewerNotes.trim() : undefined,
        reviewedBy: req.auth!.email,
      });
      if (!updated) {
        return res.status(404).json({ error: 'Research paper not found.', code: 'NOT_FOUND' });
      }
      return res.json({ paper: updated });
    }
  );

  // =========================================================================
  // ADMIN & EDITOR DASHBOARD MANAGEMENT ROUTES
  // =========================================================================
  app.get(
    '/api/admin/research/papers',
    requireAuth,
    requireRole(['admin', 'editor', 'researcher']),
    async (_req: LibraryAuthRequest, res: Response) => {
      const papers = await getAllResearchPapers();
      return res.json({ papers });
    }
  );

  app.delete(
    '/api/admin/research/papers/:id',
    requireAuth,
    requireRole(['admin']),
    async (req: LibraryAuthRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await deleteResearchPaper(id);
      return res.json({ ok: true });
    }
  );

  app.post(
    '/api/admin/library/books',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (req: LibraryAuthRequest, res: Response) => {
      const body = req.body as {
        id?: unknown;
        titleAr?: unknown;
        titleEn?: unknown;
        authorNameAr?: unknown;
        authorNameEn?: unknown;
        categoryId?: unknown;
        epistemologyTier?: unknown;
        editionInfo?: unknown;
        editorName?: unknown;
        publisher?: unknown;
        compositionDate?: unknown;
        descriptionAr?: unknown;
        descriptionEn?: unknown;
        chapterTitleAr?: unknown;
        pageContentAr?: unknown;
        pageContentEn?: unknown;
        copyrightStatus?: unknown;
        downloadAllowed?: unknown;
        coverImage?: unknown;
      };

      const titleAr = typeof body?.titleAr === 'string' ? body.titleAr.trim() : '';
      const authorNameAr = typeof body?.authorNameAr === 'string' ? body.authorNameAr.trim() : '';
      const descriptionAr = typeof body?.descriptionAr === 'string' ? body.descriptionAr.trim() : '';
      const pageContentAr = typeof body?.pageContentAr === 'string' ? body.pageContentAr.trim() : descriptionAr;

      if (titleAr.length < 2 || authorNameAr.length < 2 || descriptionAr.length < 10) {
        return res.status(400).json({
          error: 'Required fields: titleAr, authorNameAr, descriptionAr.',
          code: 'INVALID_BOOK',
        });
      }

      const categoryId: LibraryCategoryId =
        typeof body?.categoryId === 'string' && VALID_CATEGORIES.has(body.categoryId as LibraryCategoryId)
          ? (body.categoryId as LibraryCategoryId)
          : 'A';
      const epistemologyTier: EpistemologyTier =
        typeof body?.epistemologyTier === 'string' && VALID_TIERS.has(body.epistemologyTier as EpistemologyTier)
          ? (body.epistemologyTier as EpistemologyTier)
          : 'commentaries';
      const copyrightStatus: CopyrightStatus =
        typeof body?.copyrightStatus === 'string' && VALID_COPYRIGHT.has(body.copyrightStatus as CopyrightStatus)
          ? (body.copyrightStatus as CopyrightStatus)
          : 'licensed_read_only';
      const downloadAllowed =
        copyrightStatus === 'public_domain_open' && body?.downloadAllowed === true;

      const id =
        typeof body?.id === 'string' && body.id.trim()
          ? body.id.trim()
          : `book-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${id}-${titleAr
        .slice(0, 20)
        .replace(/[^\u0600-\u06FFa-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;

      const nowDate = new Date().toISOString().slice(0, 10);
      const chapterTitleAr =
        typeof body?.chapterTitleAr === 'string' && body.chapterTitleAr.trim()
          ? body.chapterTitleAr.trim()
          : 'الفصل الأول';

      const newBook: LibraryBook = {
        id,
        slug: slug || id,
        categoryId,
        epistemologyTier,
        title: {
          ar: titleAr,
          en: typeof body?.titleEn === 'string' && body.titleEn.trim() ? body.titleEn.trim() : titleAr,
        },
        subtitle: { ar: descriptionAr.slice(0, 110), en: descriptionAr.slice(0, 110) },
        authorId: 'auth-almasih-board',
        authorName: {
          ar: authorNameAr,
          en:
            typeof body?.authorNameEn === 'string' && body.authorNameEn.trim()
              ? body.authorNameEn.trim()
              : authorNameAr,
        },
        coverImage:
          typeof body?.coverImage === 'string' && body.coverImage.startsWith('/')
            ? body.coverImage
            : '/src/assets/images/book_cover_jawab_sahih_1796642978030.jpg',
        description: {
          ar: descriptionAr,
          en:
            typeof body?.descriptionEn === 'string' && body.descriptionEn.trim()
              ? body.descriptionEn.trim()
              : descriptionAr,
        },
        compositionDate: {
          ar: typeof body?.compositionDate === 'string' && body.compositionDate.trim() ? body.compositionDate.trim() : nowDate,
          en: typeof body?.compositionDate === 'string' && body.compositionDate.trim() ? body.compositionDate.trim() : nowDate,
        },
        editionInfo: {
          ar: typeof body?.editionInfo === 'string' && body.editionInfo.trim() ? body.editionInfo.trim() : 'الطبعة الرقمية المحققة',
          en: typeof body?.editionInfo === 'string' && body.editionInfo.trim() ? body.editionInfo.trim() : 'Digital Verified Edition',
        },
        editorName: {
          ar: typeof body?.editorName === 'string' && body.editorName.trim() ? body.editorName.trim() : 'هيئة التحرير العلمي',
          en: typeof body?.editorName === 'string' && body.editorName.trim() ? body.editorName.trim() : 'Editorial Board',
        },
        publisher: {
          ar: typeof body?.publisher === 'string' && body.publisher.trim() ? body.publisher.trim() : 'موقع المسيح عليه السلام',
          en: typeof body?.publisher === 'string' && body.publisher.trim() ? body.publisher.trim() : 'Al-Masih (AS) Library',
        },
        totalPages: 1,
        volumesCount: 1,
        language: 'ar_en',
        copyrightStatus,
        downloadAllowed,
        copyrightNotice: {
          ar: downloadAllowed
            ? 'كتاب متاح للقراءة والتحميل.'
            : 'محفوظ الحقوق — القراءة عبر القارئ الداخلي فقط.',
          en: downloadAllowed
            ? 'Open for in-site reading and download.'
            : 'Copyright protected — in-site reading only.',
        },
        readCount: 1,
        keywords: [titleAr, authorNameAr],
        toc: [
          {
            id: 'ch-1',
            chapterTitle: { ar: chapterTitleAr, en: chapterTitleAr },
            startPage: 1,
            volumeNumber: 1,
          },
        ],
        pages: [
          {
            pageNumber: 1,
            volumeNumber: 1,
            chapterId: 'ch-1',
            chapterTitle: { ar: chapterTitleAr, en: chapterTitleAr },
            arabicText: pageContentAr,
            englishText:
              typeof body?.pageContentEn === 'string' && body.pageContentEn.trim()
                ? body.pageContentEn.trim()
                : pageContentAr,
          },
        ],
        createdAt: nowDate,
        updatedAt: nowDate,
      };

      const saved = await upsertLibraryBook(newBook);
      return res.status(201).json({ book: saved });
    }
  );

  app.delete(
    '/api/admin/library/books/:id',
    requireAuth,
    requireRole(['admin']),
    async (req: LibraryAuthRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await deleteLibraryBook(id);
      return res.json({ ok: true });
    }
  );

  app.post(
    '/api/admin/library/authors',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (req: LibraryAuthRequest, res: Response) => {
      const body = req.body as {
        nameAr?: unknown;
        nameEn?: unknown;
        eraAr?: unknown;
        bioAr?: unknown;
      };
      const nameAr = typeof body?.nameAr === 'string' ? body.nameAr.trim() : '';
      const bioAr = typeof body?.bioAr === 'string' ? body.bioAr.trim() : '';
      if (nameAr.length < 2 || bioAr.length < 10) {
        return res.status(400).json({ error: 'Valid nameAr and bioAr required.', code: 'INVALID_AUTHOR' });
      }
      const id = `auth-${crypto.randomUUID().slice(0, 8)}`;
      const author: AuthorProfile = {
        id,
        slug: id,
        name: {
          ar: nameAr,
          en: typeof body?.nameEn === 'string' && body.nameEn.trim() ? body.nameEn.trim() : nameAr,
        },
        eraLabel: {
          ar: typeof body?.eraAr === 'string' && body.eraAr.trim() ? body.eraAr.trim() : 'باحث / مؤلف',
          en: typeof body?.eraAr === 'string' && body.eraAr.trim() ? body.eraAr.trim() : 'Scholar',
        },
        biography: { ar: bioAr, en: bioAr },
        majorWorks: [],
        scholarlyMethod: { ar: 'التوثيق العلمي والنصي', en: 'Textual & Historical Verification' },
      };
      const saved = await upsertAuthorProfile(author);
      return res.status(201).json({ author: saved });
    }
  );

  app.get(
    '/api/admin/library/comments',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (_req: LibraryAuthRequest, res: Response) => {
      const comments = await getBookComments();
      return res.json({ comments });
    }
  );

  app.patch(
    '/api/admin/library/comments/:id',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (req: LibraryAuthRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const status = (req.body as { status?: unknown })?.status;
      if (status !== 'published' && status !== 'hidden') {
        return res.status(400).json({ error: 'Invalid comment status.', code: 'INVALID_INPUT' });
      }
      const updated = await updateBookCommentStatus(id, status);
      if (!updated) {
        return res.status(404).json({ error: 'Comment not found.', code: 'NOT_FOUND' });
      }
      return res.json({ comment: updated });
    }
  );

  app.delete(
    '/api/admin/library/comments/:id',
    requireAuth,
    requireRole(['admin', 'editor']),
    async (req: LibraryAuthRequest, res: Response) => {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const ok = await deleteBookComment(id);
      return res.json({ ok });
    }
  );
}
