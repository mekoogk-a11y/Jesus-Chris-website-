import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Lock,
  Moon,
  Search,
  Share2,
  Sparkles,
  StickyNote,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PublicUser, SupportedLanguage } from '../types/knowledge.ts';
import type {
  LibraryBook,
  ReaderBookmark,
  ReaderNote,
  ReaderState,
} from '../types/library.ts';
import { isRtlLanguage, pickLocalized } from '../lib/i18n/translations.ts';
import { getEpistemologyTierLabel, isArabicLocale } from '../lib/library/labels.ts';
import { applySeoMetadata, buildBookJsonLd } from '../lib/seo/metadata.ts';

interface BookReaderViewProps {
  lang: SupportedLanguage;
  bookSlug: string;
  initialPage?: number;
  books: LibraryBook[];
  user: PublicUser | null;
  token: string | null;
  onBackToBook: (slug: string) => void;
  onAskAiAboutPage: (prompt: string) => void;
}

const ZOOM_LEVELS = [75, 90, 100, 115, 130, 150, 175];

function makeLocalStorageKey(bookId: string): string {
  return `almasih_reader_state_${bookId}`;
}

export function BookReaderView({
  lang,
  bookSlug,
  initialPage = 1,
  books,
  user,
  token,
  onBackToBook,
  onAskAiAboutPage,
}: BookReaderViewProps) {
  const isAr = isArabicLocale(lang);
  const isRtl = isRtlLanguage(lang);
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const book = books.find((b) => b.slug === bookSlug || b.id === bookSlug);

  const [currentPageNum, setCurrentPageNum] = useState<number>(Math.max(1, initialPage));
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [readerTheme, setReaderTheme] = useState<'day' | 'sepia' | 'night'>('day');
  const [tocOpen, setTocOpen] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>([]);
  const [notes, setNotes] = useState<ReaderNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  // Hydrate persisted state on mount/book change
  useEffect(() => {
    if (!book) return;
    applySeoMetadata({
      title: `${pickLocalized(book.title, lang)} — ${isAr ? 'القارئ الرقمي' : 'Reader'}`,
      description: pickLocalized(book.description, lang),
      lang,
      jsonLd: buildBookJsonLd(book, lang),
    });

    // Record view count once per book entry
    fetch(`/api/library/books/${encodeURIComponent(book.slug)}/view`, { method: 'POST' }).catch(
      () => {}
    );

    const applyState = (st: Partial<ReaderState>) => {
      if (initialPage && initialPage > 1) {
        setCurrentPageNum(Math.min(book.pages.length, initialPage));
      } else if (typeof st.lastPage === 'number' && st.lastPage >= 1) {
        setCurrentPageNum(Math.min(book.pages.length, st.lastPage));
      }
      if (typeof st.zoomPercent === 'number') setZoomPercent(st.zoomPercent);
      if (st.readerTheme) setReaderTheme(st.readerTheme);
      if (Array.isArray(st.bookmarks)) setBookmarks(st.bookmarks);
      if (Array.isArray(st.notes)) setNotes(st.notes);
    };

    try {
      const raw = localStorage.getItem(makeLocalStorageKey(book.id));
      if (raw) applyState(JSON.parse(raw) as Partial<ReaderState>);
    } catch {
      // ignore local storage error
    }

    if (token && user) {
      fetch(`/api/reader/state/${encodeURIComponent(book.id)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((d: { state?: ReaderState | null }) => {
          if (d.state) applyState(d.state);
        })
        .catch(() => {});
    }
  }, [book, initialPage, token, user, lang, isAr]);

  // Persist helper
  const persistState = useCallback(
    (patch: {
      lastPage?: number;
      zoomPercent?: number;
      readerTheme?: 'day' | 'sepia' | 'night';
      bookmarks?: ReaderBookmark[];
      notes?: ReaderNote[];
    }) => {
      if (!book) return;
      const activePageObj =
        book.pages.find((p) => p.pageNumber === (patch.lastPage ?? currentPageNum)) || book.pages[0];
      const nextState: ReaderState = {
        bookId: book.id,
        lastPage: patch.lastPage ?? currentPageNum,
        lastVolume: activePageObj?.volumeNumber || 1,
        zoomPercent: patch.zoomPercent ?? zoomPercent,
        readerTheme: patch.readerTheme ?? readerTheme,
        bookmarks: patch.bookmarks ?? bookmarks,
        notes: patch.notes ?? notes,
        updatedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(makeLocalStorageKey(book.id), JSON.stringify(nextState));
      } catch {
        // ignore quota
      }
      if (token && user) {
        fetch(`/api/reader/state/${encodeURIComponent(book.id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(nextState),
        }).catch(() => {});
      }
    },
    [book, currentPageNum, zoomPercent, readerTheme, bookmarks, notes, token, user]
  );

  // Sync draft when page changes
  useEffect(() => {
    const existing = notes.find((n) => n.pageNumber === currentPageNum);
    setNoteDraft(existing?.text || '');
  }, [currentPageNum, notes]);

  const inBookSearchHits = useMemo(() => {
    if (!book || !searchTerm.trim()) return [];
    const q = searchTerm.trim().toLowerCase();
    return book.pages.filter(
      (p) =>
        p.arabicText.toLowerCase().includes(q) ||
        p.englishText.toLowerCase().includes(q) ||
        p.chapterTitle.ar.toLowerCase().includes(q) ||
        p.chapterTitle.en.toLowerCase().includes(q)
    );
  }, [book, searchTerm]);

  if (!book) {
    return (
      <div className="rounded-xl border border-[#E7E4DC] bg-white dark:bg-[#0D1D17] p-8 text-center">
        <p>{isAr ? 'تعذر تحميل الكتاب المطلوب.' : 'Requested book could not be loaded.'}</p>
      </div>
    );
  }

  const totalPages = book.pages.length;
  const pageData =
    book.pages.find((p) => p.pageNumber === currentPageNum) || book.pages[0];
  const isCurrentBookmarked = bookmarks.some((b) => b.pageNumber === pageData.pageNumber);
  const tierMeta = getEpistemologyTierLabel(book.epistemologyTier, lang);

  const goToPage = (pageNum: number) => {
    const clamped = Math.min(totalPages, Math.max(1, pageNum));
    setCurrentPageNum(clamped);
    persistState({ lastPage: clamped });
  };

  const changeZoom = (delta: number) => {
    const currIdx = ZOOM_LEVELS.indexOf(zoomPercent);
    const nextIdx =
      currIdx === -1 ? 2 : Math.min(ZOOM_LEVELS.length - 1, Math.max(0, currIdx + delta));
    const nextZoom = ZOOM_LEVELS[nextIdx];
    setZoomPercent(nextZoom);
    persistState({ zoomPercent: nextZoom });
  };

  const toggleBookmark = () => {
    let next: ReaderBookmark[];
    if (isCurrentBookmarked) {
      next = bookmarks.filter((b) => b.pageNumber !== pageData.pageNumber);
    } else {
      next = [
        {
          id: `bm-${Date.now()}`,
          pageNumber: pageData.pageNumber,
          volumeNumber: pageData.volumeNumber,
          label: `${pickLocalized(pageData.chapterTitle, lang)} (${pageData.pageNumber})`,
          createdAt: new Date().toISOString(),
        },
        ...bookmarks,
      ];
    }
    setBookmarks(next);
    persistState({ bookmarks: next });
  };

  const handleSaveNote = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = noteDraft.trim();
    const filtered = notes.filter((n) => n.pageNumber !== pageData.pageNumber);
    const next = cleaned
      ? [
          {
            id: `note-${pageData.pageNumber}`,
            pageNumber: pageData.pageNumber,
            volumeNumber: pageData.volumeNumber,
            text: cleaned,
            updatedAt: new Date().toISOString(),
          },
          ...filtered,
        ]
      : filtered;
    setNotes(next);
    persistState({ notes: next });
  };

  const handleSharePage = async () => {
    const shareUrl = `${window.location.origin}/#reader/${book.slug}?page=${pageData.pageNumber}`;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    } catch {
      // ignore clipboard fallback
    }
  };

  const readerCanvasClass =
    readerTheme === 'night'
      ? 'bg-[#07130F] text-[#F5F2EA] border-emerald-900'
      : readerTheme === 'sepia'
      ? 'bg-[#F5EEDF] text-[#2B2418] border-[#DFD2B7]'
      : 'bg-white text-[#1C1917] border-[#E7E4DC]';

  return (
    <div className="space-y-4" data-testid="book-reader-view">
      {/* Reader Control Bar */}
      <div className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onBackToBook(book.slug)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#E5C76B] hover:border-[#B68D40] cursor-pointer shrink-0"
          >
            <BackArrow className="w-3.5 h-3.5" />
            <span>{isAr ? 'بيانات الكتاب' : 'Book Details'}</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[#064E3B] dark:text-[#F5F2EA] truncate">
              {pickLocalized(book.title, lang)}
            </h1>
            <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD] truncate">
              {pickLocalized(book.editionInfo, lang)} ·{' '}
              {isAr
                ? `المجلد ${pageData.volumeNumber} · صفحة ${pageData.pageNumber} من ${totalPages}`
                : `Vol. ${pageData.volumeNumber} · Page ${pageData.pageNumber} of ${totalPages}`}
            </p>
          </div>
        </div>

        {/* Zoom, Theme, TOC & Share Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTocOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 hover:border-[#B68D40] cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span>{isAr ? 'الفهرس' : 'TOC'}</span>
          </button>

          <button
            type="button"
            data-testid="reader-zoom-out"
            onClick={() => changeZoom(-1)}
            aria-label={isAr ? 'تصغير الخط' : 'Zoom out'}
            className="p-1.5 rounded-lg border border-[#E7E4DC] dark:border-emerald-800 hover:border-[#B68D40] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span
            data-testid="reader-zoom-value"
            className="px-1.5 text-xs font-mono-tabular text-[#064E3B] dark:text-[#E5C76B]"
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            data-testid="reader-zoom-in"
            onClick={() => changeZoom(1)}
            aria-label={isAr ? 'تكبير الخط' : 'Zoom in'}
            className="p-1.5 rounded-lg border border-[#E7E4DC] dark:border-emerald-800 hover:border-[#B68D40] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {/* Reader Visual Mode (Day / Sepia / Night) */}
          <div className="flex items-center rounded-lg border border-[#E7E4DC] dark:border-emerald-800 overflow-hidden ms-1">
            {(['day', 'sepia', 'night'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`reader-theme-${mode}`}
                onClick={() => {
                  setReaderTheme(mode);
                  persistState({ readerTheme: mode });
                }}
                className={`px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  readerTheme === mode
                    ? 'bg-[#064E3B] text-white'
                    : 'text-[#57534E] dark:text-[#D6D3CD]'
                }`}
              >
                {mode === 'day' ? (
                  <Sun className="w-3.5 h-3.5 inline" />
                ) : mode === 'night' ? (
                  <Moon className="w-3.5 h-3.5 inline" />
                ) : (
                  <span>{isAr ? 'ورقي' : 'Sepia'}</span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="reader-bookmark-btn"
            onClick={toggleBookmark}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
              isCurrentBookmarked
                ? 'bg-[#B68D40] text-white border-[#B68D40]'
                : 'border-[#E7E4DC] dark:border-emerald-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isAr ? (isCurrentBookmarked ? 'علامة محفوظة' : 'علامة مرجعية') : 'Bookmark'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSharePage()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 cursor-pointer"
          >
            {shareCopied ? <Check className="w-3.5 h-3.5 text-[#047857]" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{shareCopied ? (isAr ? 'نُسخ الرابط' : 'Copied') : (isAr ? 'مشاركة' : 'Share')}</span>
          </button>

          {book.downloadAllowed && book.copyrightStatus === 'public_domain_open' ? (
            <a
              href={`/api/library/books/${encodeURIComponent(book.slug)}/download`}
              download={`${book.slug}.txt`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تنزيل' : 'Download'}</span>
            </a>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#B68D40] dark:text-[#E5C76B]">
              <Lock className="w-3.5 h-3.5" />
              <span>{isAr ? 'التنزيل محظور' : 'No Download'}</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Reader Grid: TOC/Search Sidebar + Reading Page Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Sidebar: TOC + In-Book Search + Bookmarks & Notes */}
        {tocOpen && (
          <aside className="lg:col-span-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-4 space-y-5">
            {/* In-book search */}
            <div className="space-y-2">
              <label htmlFor="reader-inbook-search" className="text-xs font-bold text-[#064E3B] dark:text-[#E5C76B]">
                {isAr ? 'البحث داخل صفحات الكتاب' : 'Search Inside Book'}
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#57534E] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  id="reader-inbook-search"
                  data-testid="reader-inbook-search"
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={isAr ? 'ابحث عن كلمة أو عبارة...' : 'Find word or phrase...'}
                  className="w-full ps-8 pe-3 py-2 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              {searchTerm.trim() && (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {inBookSearchHits.length === 0 ? (
                    <p className="text-[11px] text-[#57534E]">
                      {isAr ? 'لا توجد نتائج مطابقة.' : 'No matches in pages.'}
                    </p>
                  ) : (
                    inBookSearchHits.map((hit) => (
                      <button
                        key={hit.pageNumber}
                        type="button"
                        onClick={() => goToPage(hit.pageNumber)}
                        className="w-full text-start px-2.5 py-1.5 text-xs rounded bg-[#FAF8F3] dark:bg-[#0A1813] hover:border-[#B68D40] border border-transparent cursor-pointer"
                      >
                        <span className="font-semibold text-[#064E3B] dark:text-[#E5C76B]">
                          {isAr ? `صفحة ${hit.pageNumber}` : `Page ${hit.pageNumber}`}
                        </span>
                        <span className="block truncate text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                          {isAr ? hit.arabicText : hit.englishText}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Interactive TOC */}
            <div className="space-y-2 border-t border-[#E7E4DC] dark:border-emerald-900/50 pt-4">
              <p className="text-xs font-bold text-[#064E3B] dark:text-[#E5C76B]">
                {isAr ? 'الفهرس التفاعلي' : 'Interactive Contents'}
              </p>
              <div className="space-y-1">
                {book.toc.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => goToPage(ch.startPage)}
                    className={`w-full text-start px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      pageData.chapterId === ch.id
                        ? 'bg-[#064E3B] text-white font-semibold'
                        : 'hover:bg-[#FAF8F3] dark:hover:bg-[#0A1813] text-[#1C1917] dark:text-[#D6D3CD]'
                    }`}
                  >
                    <span className="truncate">{pickLocalized(ch.chapterTitle, lang)}</span>
                    <span className="font-mono-tabular opacity-80 shrink-0">{ch.startPage}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Personal Note on Current Page */}
            <form
              onSubmit={handleSaveNote}
              className="space-y-2 border-t border-[#E7E4DC] dark:border-emerald-900/50 pt-4"
            >
              <label
                htmlFor="reader-page-note"
                className="flex items-center gap-1.5 text-xs font-bold text-[#064E3B] dark:text-[#E5C76B]"
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span>
                  {isAr ? `ملاحظاتك على صفحة ${pageData.pageNumber}` : `Personal Note (Page ${pageData.pageNumber})`}
                </span>
              </label>
              <textarea
                id="reader-page-note"
                data-testid="reader-note-input"
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={isAr ? 'دوّن فائدة أو إحالة بحثية لهذه الصفحة...' : 'Write a research note for this page...'}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
              />
              <button
                type="submit"
                data-testid="reader-save-note-btn"
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white cursor-pointer"
              >
                {isAr ? 'حفظ الملاحظة' : 'Save Note'}
              </button>
            </form>

            {/* Saved Bookmarks */}
            {bookmarks.length > 0 && (
              <div className="space-y-1.5 border-t border-[#E7E4DC] dark:border-emerald-900/50 pt-4">
                <p className="text-xs font-bold text-[#B68D40] dark:text-[#E5C76B]">
                  {isAr ? 'العلامات المحفوظة' : 'Saved Bookmarks'}
                </p>
                {bookmarks.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => goToPage(bm.pageNumber)}
                    className="w-full text-start px-2.5 py-1.5 text-xs rounded bg-[#FAF8F3] dark:bg-[#0A1813] hover:text-[#064E3B] cursor-pointer truncate"
                  >
                    {bm.label}
                  </button>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* Reading Canvas */}
        <article
          className={`${tocOpen ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-xl border p-6 sm:p-10 space-y-6 transition-colors ${readerCanvasClass}`}
        >
          {/* Page Citation Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-current/15 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#B68D40]" />
              <span className="font-semibold">{pickLocalized(pageData.chapterTitle, lang)}</span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span className={tierMeta.badgeTone}>{tierMeta.label}</span>
            </div>
            <span className="font-mono-tabular font-semibold text-[#B68D40]">
              {isAr
                ? `المجلد ${pageData.volumeNumber} · ص ${pageData.pageNumber} / ${totalPages}`
                : `Vol. ${pageData.volumeNumber} · p. ${pageData.pageNumber} / ${totalPages}`}
            </span>
          </div>

          {/* Scaled Typography Content */}
          <div
            style={{ fontSize: `${zoomPercent}%` }}
            className="space-y-6 leading-loose select-text"
          >
            <div dir="rtl" lang="ar" className="font-quran text-[1.25em] whitespace-pre-line">
              {pageData.arabicText}
            </div>

            {pageData.englishText && (
              <div
                dir="ltr"
                lang="en"
                className="pt-5 border-t border-current/10 text-[0.95em] leading-relaxed opacity-90 whitespace-pre-line"
              >
                <p className="text-[0.75em] font-semibold uppercase tracking-wider text-[#B68D40] mb-1">
                  English Scholarly Reference
                </p>
                {pageData.englishText}
              </div>
            )}
          </div>

          {/* Footnotes */}
          {pageData.footnotes && pageData.footnotes.length > 0 && (
            <div className="pt-4 border-t border-current/15 text-xs opacity-80 space-y-1">
              <p className="font-semibold text-[#B68D40]">
                {isAr ? 'التخريج والحواشي:' : 'Citations & Footnotes:'}
              </p>
              {pageData.footnotes.map((fn, i) => (
                <p key={i}>• {fn}</p>
              ))}
            </div>
          )}

          {/* Ask Eissa AI CTA about current page */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                onAskAiAboutPage(
                  isAr
                    ? `اشرح وحلّل ما ورد في كتاب «${book.title.ar}» (المجلد ${pageData.volumeNumber}، صفحة ${pageData.pageNumber}): ${pageData.chapterTitle.ar}`
                    : `Analyze "${book.title.en}" (Vol. ${pageData.volumeNumber}, p. ${pageData.pageNumber}): ${pageData.chapterTitle.en}`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#B68D40]/60 text-[#064E3B] dark:text-[#E5C76B] bg-[#FAF8F3] dark:bg-[#0A1813] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B68D40]" />
              <span>{isAr ? 'اسأل عيسى AI عن هذه الصفحة' : 'Ask Eissa AI About This Page'}</span>
            </button>

            {/* Pagination Footer */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="reader-prev-page"
                disabled={pageData.pageNumber <= 1}
                onClick={() => goToPage(pageData.pageNumber - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-current/20 disabled:opacity-35 cursor-pointer"
              >
                {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{isAr ? 'السابقة' : 'Prev'}</span>
              </button>
              <span className="text-xs font-mono-tabular px-2">
                {pageData.pageNumber} / {totalPages}
              </span>
              <button
                type="button"
                data-testid="reader-next-page"
                disabled={pageData.pageNumber >= totalPages}
                onClick={() => goToPage(pageData.pageNumber + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-35 cursor-pointer"
              >
                <span>{isAr ? 'التالية' : 'Next'}</span>
                {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
