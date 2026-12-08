import type { SupportedLanguage } from '../../types/knowledge.ts';
import type { LibraryBook, ResearchPaper } from '../../types/library.ts';

interface SeoMetaOptions {
  title: string;
  description: string;
  lang: SupportedLanguage;
  jsonLd?: Record<string, unknown>;
}

export function applySeoMetadata(opts: SeoMetaOptions): void {
  if (typeof document === 'undefined') return;
  document.title = opts.title;

  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', opts.description);
  setMeta('meta[property="og:title"]', opts.title);
  setMeta('meta[property="og:description"]', opts.description);

  let scriptEl = document.getElementById('al-masih-dynamic-jsonld') as HTMLScriptElement | null;
  if (opts.jsonLd) {
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'al-masih-dynamic-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(opts.jsonLd);
  } else if (scriptEl) {
    scriptEl.remove();
  }
}

export function buildBookJsonLd(book: LibraryBook, lang: SupportedLanguage): Record<string, unknown> {
  const isAr = lang === 'ar' || lang === 'ur';
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: isAr ? book.title.ar : book.title.en,
    author: {
      '@type': 'Person',
      name: isAr ? book.authorName.ar : book.authorName.en,
    },
    bookEdition: isAr ? book.editionInfo.ar : book.editionInfo.en,
    publisher: {
      '@type': 'Organization',
      name: isAr ? book.publisher.ar : book.publisher.en,
    },
    numberOfPages: book.totalPages,
    inLanguage: ['ar', 'en'],
    description: isAr ? book.description.ar : book.description.en,
  };
}

export function buildPaperJsonLd(paper: ResearchPaper, lang: SupportedLanguage): Record<string, unknown> {
  const isAr = lang === 'ar' || lang === 'ur';
  return {
    '@context': 'https://schema.org',
    '@type': 'ScholarlyArticle',
    headline: isAr ? paper.title.ar : paper.title.en,
    author: {
      '@type': 'Person',
      name: paper.researcherName,
    },
    datePublished: paper.publishedDate,
    keywords: paper.keywords.join(', '),
    abstract: isAr ? paper.abstract.ar : paper.abstract.en,
  };
}
