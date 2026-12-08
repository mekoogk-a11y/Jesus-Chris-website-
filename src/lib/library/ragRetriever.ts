import type { KnowledgeEntry, SupportedLanguage } from '../../types/knowledge.ts';
import type {
  EpistemologyTier,
  LibraryBook,
  LibraryRagHit,
  ResearchPaper,
} from '../../types/library.ts';
import { normalizeArabicAndText, tokenizeQuery } from '../agents/searchScoring.ts';
import { CURATED_LIBRARY_BOOKS } from './booksData.ts';
import { CURATED_RESEARCH_PAPERS } from './researchPapersData.ts';
import { getEpistemologyTierLabel } from './labels.ts';

const RAG_SYNONYMS: Record<string, string[]> = {
  تيمية: ['الجواب', 'الصحيح', 'نيقية', 'التثليث', 'بولس', 'taymiyyah', 'jawab'],
  القيم: ['هداية', 'الحيارى', 'الصلب', 'الفداء', 'qayyim', 'hidayat'],
  الهندي: ['اظهار', 'الحق', 'السند', 'السينائية', 'المخطوطات', 'hindi', 'izhar'],
  حزم: ['الفصل', 'الملل', 'hazm', 'fisal'],
  مريم: ['الصديقة', 'عمران', 'البشارة', 'المهد', 'maryam', 'mary'],
  عيسى: ['المسيح', 'النبي', 'الرفع', 'النزول', 'isa', 'jesus', 'messiah'],
  الصلب: ['شبه', 'الرفع', 'الفداء', 'crucifixion', 'ascension'],
  المخطوطات: ['السينائية', 'قمران', 'اليونانية', 'sinaiticus', 'qumran', 'manuscripts'],
  بولس: ['الطرسوسي', 'غلاطية', 'الشريعة', 'المجامع', 'paul'],
};

function expandRagTokens(query: string): string[] {
  const tokens = tokenizeQuery(query);
  const expanded = new Set<string>(tokens);
  for (const t of tokens) {
    const extras = RAG_SYNONYMS[t];
    if (extras) {
      for (const word of extras) {
        expanded.add(normalizeArabicAndText(word));
      }
    }
  }
  return Array.from(expanded);
}

function makeExcerpt(text: string, tokens: string[], maxLen = 280): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const norm = normalizeArabicAndText(clean);
  for (const t of tokens) {
    const idx = norm.indexOf(t);
    if (idx > 25) {
      const start = Math.max(0, idx - 60);
      return `${start > 0 ? '...' : ''}${clean.slice(start, start + maxLen)}...`;
    }
  }
  return `${clean.slice(0, maxLen)}...`;
}

export function classifyEntryToEpistemologyTier(entry: KnowledgeEntry): EpistemologyTier {
  if (
    entry.verificationGrade === 'quran_qati' ||
    entry.verificationGrade === 'sahih' ||
    entry.verificationGrade === 'hasan' ||
    entry.verificationGrade === 'historical_primary'
  ) {
    return 'primary_sources';
  }
  if (entry.verificationGrade === 'tafsir_muatamad') {
    return 'commentaries';
  }
  return 'modern_studies';
}

export function searchLibraryRag(options: {
  query: string;
  language: SupportedLanguage;
  books?: LibraryBook[];
  papers?: ResearchPaper[];
  limit?: number;
}): {
  hits: LibraryRagHit[];
  tierSummary: Record<EpistemologyTier, number>;
} {
  const {
    query,
    language,
    books = CURATED_LIBRARY_BOOKS,
    papers = CURATED_RESEARCH_PAPERS,
    limit = 6,
  } = options;

  const isAr = language === 'ar' || language === 'ur';
  const tokens = expandRagTokens(query);
  const normQ = normalizeArabicAndText(query);

  const tierSummary: Record<EpistemologyTier, number> = {
    primary_sources: 0,
    commentaries: 0,
    modern_studies: 0,
    unrefereed_research: 0,
    user_contributions: 0,
  };

  if (tokens.length === 0) {
    return { hits: [], tierSummary };
  }

  const hits: LibraryRagHit[] = [];

  for (const book of books) {
    const metaNorm = normalizeArabicAndText(
      `${book.title.ar} ${book.title.en} ${book.authorName.ar} ${book.authorName.en} ${book.keywords.join(' ')}`
    );
    let metaBonus = 0;
    for (const t of tokens) {
      if (metaNorm.includes(t)) metaBonus += 2;
    }

    for (const page of book.pages) {
      const content = isAr ? page.arabicText : page.englishText;
      const bodyNorm = normalizeArabicAndText(
        `${page.chapterTitle.ar} ${page.chapterTitle.en} ${page.arabicText} ${page.englishText}`
      );

      let score = metaBonus;
      for (const t of tokens) {
        if (bodyNorm.includes(t)) {
          score += 3;
        }
      }
      if (normQ.length >= 4 && bodyNorm.includes(normQ)) {
        score += 7;
      }

      if (score >= 4) {
        hits.push({
          hitId: `${book.id}-p${page.pageNumber}`,
          bookId: book.id,
          bookSlug: book.slug,
          bookTitle: isAr ? book.title.ar : book.title.en,
          author: isAr ? book.authorName.ar : book.authorName.en,
          edition: isAr ? book.editionInfo.ar : book.editionInfo.en,
          volumeNumber: page.volumeNumber,
          pageNumber: page.pageNumber,
          chapterTitle: isAr ? page.chapterTitle.ar : page.chapterTitle.en,
          excerpt: makeExcerpt(content, tokens),
          epistemologyTier: book.epistemologyTier,
          categoryId: book.categoryId,
          score,
          sourceType: 'book_page',
        });
      }
    }
  }

  for (const paper of papers) {
    if (paper.reviewStatus === 'rejected') continue;
    const tier: EpistemologyTier =
      paper.reviewStatus === 'approved' ? paper.epistemologyTier : 'unrefereed_research';
    const textNorm = normalizeArabicAndText(
      `${paper.title.ar} ${paper.title.en} ${paper.abstract.ar} ${paper.abstract.en} ${paper.keywords.join(' ')} ${paper.body.ar}`
    );
    let score = 0;
    for (const t of tokens) {
      if (textNorm.includes(t)) score += 3;
    }
    if (score >= 4) {
      hits.push({
        hitId: `paper-${paper.id}`,
        bookId: paper.id,
        bookSlug: paper.slug,
        bookTitle: isAr ? paper.title.ar : paper.title.en,
        author: paper.researcherName,
        edition: isAr
          ? `مركز البحوث (${paper.publishedDate})`
          : `Research Center (${paper.publishedDate})`,
        volumeNumber: 1,
        pageNumber: 1,
        chapterTitle: isAr ? 'ملخص البحث المحكم' : 'Research Abstract',
        excerpt: makeExcerpt(isAr ? paper.abstract.ar : paper.abstract.en, tokens),
        epistemologyTier: tier,
        categoryId: paper.categoryId,
        score: paper.reviewStatus === 'approved' ? score : Math.max(2, score - 2),
        sourceType: 'research_paper',
        paperId: paper.id,
      });
    }
  }

  const ranked = hits
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  for (const h of ranked) {
    tierSummary[h.epistemologyTier] += 1;
  }

  return { hits: ranked, tierSummary };
}

export function buildLibraryRagContextForGemini(
  hits: LibraryRagHit[],
  kbEntries: KnowledgeEntry[],
  language: SupportedLanguage
): string {
  const grouped: Record<EpistemologyTier, unknown[]> = {
    primary_sources: [],
    commentaries: [],
    modern_studies: [],
    unrefereed_research: [],
    user_contributions: [],
  };

  for (const entry of kbEntries) {
    const tier = classifyEntryToEpistemologyTier(entry);
    grouped[tier].push({
      sourceKind: 'knowledge_entry',
      id: entry.id,
      epistemologyTier: tier,
      tierLabel: getEpistemologyTierLabel(tier, language).label,
      title: language === 'ar' || language === 'ur' ? entry.title.ar : entry.title.en,
      arabicOriginal: entry.arabicOriginal,
      work: entry.historicalWork || entry.tafsirBook || entry.hadithCollection || entry.surahName,
      author: entry.historicalAuthor || entry.mufassir || entry.narrator,
      volume: entry.volume,
      page: entry.page,
      summary: language === 'ar' || language === 'ur' ? entry.summary.ar : entry.summary.en,
      sourceUrl: entry.sourceUrl,
    });
  }

  for (const hit of hits) {
    grouped[hit.epistemologyTier].push({
      sourceKind: hit.sourceType,
      epistemologyTier: hit.epistemologyTier,
      tierLabel: getEpistemologyTierLabel(hit.epistemologyTier, language).label,
      bookTitle: hit.bookTitle,
      bookSlug: hit.bookSlug,
      author: hit.author,
      edition: hit.edition,
      volume: hit.volumeNumber,
      page: hit.pageNumber,
      chapter: hit.chapterTitle,
      excerpt: hit.excerpt,
    });
  }

  return JSON.stringify(grouped, null, 2);
}

export function generateSitemapXml(
  baseUrl: string,
  books: LibraryBook[],
  papers: ResearchPaper[]
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const nowDate = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; lastmod: string; priority: string }> = [
    { loc: `${cleanBase}/`, lastmod: nowDate, priority: '1.0' },
    { loc: `${cleanBase}/#library`, lastmod: nowDate, priority: '0.9' },
    { loc: `${cleanBase}/#research`, lastmod: nowDate, priority: '0.9' },
    { loc: `${cleanBase}/#encyclopedia`, lastmod: nowDate, priority: '0.8' },
    { loc: `${cleanBase}/#chat`, lastmod: nowDate, priority: '0.8' },
  ];

  for (const book of books) {
    urls.push({
      loc: `${cleanBase}/#book/${encodeURIComponent(book.slug)}`,
      lastmod: book.updatedAt || nowDate,
      priority: '0.8',
    });
  }

  for (const paper of papers) {
    if (paper.reviewStatus === 'approved') {
      urls.push({
        loc: `${cleanBase}/#research/${encodeURIComponent(paper.slug)}`,
        lastmod: paper.publishedDate || nowDate,
        priority: '0.7',
      });
    }
  }

  const urlNodes = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
}
