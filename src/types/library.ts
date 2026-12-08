import type { LocalizedText, SupportedLanguage } from './knowledge.ts';

/**
 * 5 Strict Epistemological Tiers separating primary revelation/sources from
 * classical commentaries, modern scholarship, unrefereed papers, and user notes.
 */
export type EpistemologyTier =
  | 'primary_sources'
  | 'commentaries'
  | 'modern_studies'
  | 'unrefereed_research'
  | 'user_contributions';

export type LibraryCategoryId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type CopyrightStatus =
  | 'public_domain_open'
  | 'licensed_read_only'
  | 'copyrighted_restricted';

export interface LibraryCategoryMeta {
  id: LibraryCategoryId;
  code: LibraryCategoryId;
  title: LocalizedText;
  description: LocalizedText;
}

export interface AuthorProfile {
  id: string;
  slug: string;
  name: LocalizedText;
  eraLabel: LocalizedText;
  biography: LocalizedText;
  majorWorks: string[];
  scholarlyMethod: LocalizedText;
}

export interface BookTocItem {
  id: string;
  chapterTitle: LocalizedText;
  startPage: number;
  volumeNumber: number;
}

export interface BookPage {
  pageNumber: number;
  volumeNumber: number;
  chapterId: string;
  chapterTitle: LocalizedText;
  arabicText: string;
  englishText: string;
  footnotes?: string[];
}

export interface LibraryBook {
  id: string;
  slug: string;
  categoryId: LibraryCategoryId;
  epistemologyTier: EpistemologyTier;
  title: LocalizedText;
  subtitle: LocalizedText;
  authorId: string;
  authorName: LocalizedText;
  coverImage: string;
  description: LocalizedText;
  compositionDate: LocalizedText;
  editionInfo: LocalizedText;
  editorName: LocalizedText;
  publisher: LocalizedText;
  totalPages: number;
  volumesCount: number;
  language: 'ar' | 'ar_en';
  copyrightStatus: CopyrightStatus;
  downloadAllowed: boolean;
  copyrightNotice: LocalizedText;
  readCount: number;
  featured?: boolean;
  keywords: string[];
  toc: BookTocItem[];
  pages: BookPage[];
  createdAt: string;
  updatedAt: string;
}

export interface LibraryRagHit {
  hitId: string;
  bookId: string;
  bookSlug: string;
  bookTitle: string;
  author: string;
  edition: string;
  volumeNumber: number;
  pageNumber: number;
  chapterTitle: string;
  excerpt: string;
  epistemologyTier: EpistemologyTier;
  categoryId: LibraryCategoryId;
  score: number;
  sourceType: 'book_page' | 'research_paper';
  paperId?: string;
}

export type ResearchReviewStatus =
  | 'pending_review'
  | 'under_review'
  | 'approved'
  | 'rejected';

export interface ResearchPaper {
  id: string;
  slug: string;
  title: LocalizedText;
  researcherName: string;
  researcherAffiliation?: string;
  submittedByUserId?: string;
  abstract: LocalizedText;
  body: LocalizedText;
  keywords: string[];
  references: string[];
  categoryId: LibraryCategoryId;
  epistemologyTier: EpistemologyTier;
  reviewStatus: ResearchReviewStatus;
  reviewerNotes?: string;
  reviewedBy?: string;
  publishedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookComment {
  id: string;
  bookId: string;
  userId: string;
  authorName: string;
  content: string;
  status: 'published' | 'hidden';
  createdAt: string;
}

export interface ReaderBookmark {
  id: string;
  pageNumber: number;
  volumeNumber: number;
  label: string;
  createdAt: string;
}

export interface ReaderNote {
  id: string;
  pageNumber: number;
  volumeNumber: number;
  text: string;
  updatedAt: string;
}

export interface ReaderState {
  bookId: string;
  lastPage: number;
  lastVolume: number;
  zoomPercent: number;
  readerTheme: 'day' | 'sepia' | 'night';
  bookmarks: ReaderBookmark[];
  notes: ReaderNote[];
  updatedAt: string;
}

export interface ChatLibraryMeta {
  libraryHits: LibraryRagHit[];
  tierSummary: Record<EpistemologyTier, number>;
  language?: SupportedLanguage;
}
