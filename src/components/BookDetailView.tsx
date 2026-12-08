import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Download,
  Lock,
  MessageSquare,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { PublicUser, SupportedLanguage } from '../types/knowledge.ts';
import type { AuthorProfile, BookComment, LibraryBook } from '../types/library.ts';
import { isRtlLanguage, pickLocalized } from '../lib/i18n/translations.ts';
import {
  getCategoryShortCode,
  getCopyrightLabel,
  getEpistemologyTierLabel,
  isArabicLocale,
} from '../lib/library/labels.ts';
import { applySeoMetadata, buildBookJsonLd } from '../lib/seo/metadata.ts';

interface BookDetailViewProps {
  lang: SupportedLanguage;
  bookSlug: string;
  books: LibraryBook[];
  authors: AuthorProfile[];
  user: PublicUser | null;
  token: string | null;
  onBackToLibrary: () => void;
  onOpenReader: (slug: string, page?: number) => void;
  onAskAiAboutBook: (prompt: string) => void;
}

export function BookDetailView({
  lang,
  bookSlug,
  books,
  authors,
  user,
  token,
  onBackToLibrary,
  onOpenReader,
  onAskAiAboutBook,
}: BookDetailViewProps) {
  const isAr = isArabicLocale(lang);
  const isRtl = isRtlLanguage(lang);
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const book = books.find((b) => b.slug === bookSlug || b.id === bookSlug);
  const author = book ? authors.find((a) => a.id === book.authorId) : undefined;

  const [comments, setComments] = useState<BookComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentNotice, setCommentNotice] = useState<string | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    if (!book) return;
    applySeoMetadata({
      title: `${pickLocalized(book.title, lang)} | ${isAr ? 'موقع المسيح عليه السلام' : 'Al-Masih (AS)'}`,
      description: pickLocalized(book.description, lang),
      lang,
      jsonLd: buildBookJsonLd(book, lang),
    });

    fetch(`/api/library/comments?bookId=${encodeURIComponent(book.id)}`)
      .then((r) => r.json())
      .then((d: { comments?: BookComment[] }) => {
        if (Array.isArray(d.comments)) setComments(d.comments);
      })
      .catch(() => {});
  }, [book, lang, isAr]);

  if (!book) {
    return (
      <div className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-8 text-center space-y-4">
        <p className="text-lg font-semibold text-[#064E3B] dark:text-[#F5F2EA]">
          {isAr ? 'الكتاب غير موجود في الفهرس الحالي' : 'Book not found in catalog'}
        </p>
        <button
          type="button"
          onClick={onBackToLibrary}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white cursor-pointer"
        >
          {isAr ? 'العودة إلى المكتبة' : 'Back to Library'}
        </button>
      </div>
    );
  }

  const tierMeta = getEpistemologyTierLabel(book.epistemologyTier, lang);

  const handleSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !user || commentText.trim().length < 3 || submittingComment) return;
    setSubmittingComment(true);
    setCommentNotice(null);
    try {
      const res = await fetch('/api/library/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookId: book.id,
          authorName: user.name,
          content: commentText.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setComments((prev) => [data.comment as BookComment, ...prev]);
        setCommentText('');
        setCommentNotice(isAr ? 'تم نشر تعليقك العلمي بنجاح.' : 'Comment published successfully.');
      } else {
        setCommentNotice(data.error || 'Failed to publish comment.');
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="space-y-8" data-testid="book-detail-view">
      {/* Breadcrumb Back Action */}
      <div>
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
        >
          <BackArrow className="w-4 h-4" />
          <span>{isAr ? 'العودة إلى المكتبة الإسلامية (A–G)' : 'Back to Islamic Library (A–G)'}</span>
        </button>
      </div>

      {/* Main Book Card */}
      <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Book Cover Column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#E7E4DC] dark:border-emerald-900 bg-[#022C22]">
            <img
              src={book.coverImage}
              alt={pickLocalized(book.title, lang)}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              data-testid="open-reader-primary-btn"
              onClick={() => onOpenReader(book.slug, 1)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#064E3B] hover:bg-[#047857] text-white transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#E5C76B]" />
              <span>{isAr ? 'اقرأ الكتاب داخل الموقع' : 'Read Book in Digital Reader'}</span>
            </button>

            {book.downloadAllowed && book.copyrightStatus === 'public_domain_open' ? (
              <a
                href={`/api/library/books/${encodeURIComponent(book.slug)}/download`}
                download={`${book.slug}.txt`}
                data-testid="book-download-btn"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl border border-[#B68D40] text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#FAF8F3] dark:hover:bg-[#0A1813] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{isAr ? 'تنزيل النسخة النصية الموثقة' : 'Download Verified Text Edition'}</span>
              </a>
            ) : (
              <div
                data-testid="book-download-locked"
                className="p-3 rounded-xl border border-[#B68D40]/40 bg-[#FAF8F3] dark:bg-[#0A1813] text-xs text-[#57534E] dark:text-[#D6D3CD] flex items-start gap-2"
              >
                <Lock className="w-4 h-4 text-[#B68D40] shrink-0 mt-0.5" />
                <span>{pickLocalized(book.copyrightNotice, lang)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onAskAiAboutBook(
                  isAr
                    ? `لخّص لي أهم محاور كتاب «${book.title.ar}» لـ ${book.authorName.ar} مع الاستشهاد بالصفحات.`
                    : `Summarize key themes of "${book.title.en}" by ${book.authorName.en} with page citations.`
                )
              }
              className="w-full px-4 py-2 text-xs font-medium rounded-xl border border-[#E7E4DC] dark:border-emerald-800 text-[#1C1917] dark:text-[#D6D3CD] hover:border-[#064E3B] cursor-pointer"
            >
              {isAr ? 'اسأل عيسى AI عن هذا الكتاب' : 'Ask Eissa AI About This Book'}
            </button>
          </div>
        </div>

        {/* Metadata, Description & TOC Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2 border-b border-[#E7E4DC] dark:border-emerald-900/60 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                {getCategoryShortCode(book.categoryId, lang)}
              </span>
              <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
              <span className={`font-semibold ${tierMeta.badgeTone}`}>{tierMeta.label}</span>
            </div>

            <h1 className="font-display-editorial text-2xl sm:text-4xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {pickLocalized(book.title, lang)}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#D6D3CD]">
              {pickLocalized(book.subtitle, lang)}
            </p>
          </div>

          {/* Complete Bibliographic Data Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FAF8F3] dark:bg-[#0A1813] p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/50">
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E]">{isAr ? 'المؤلف' : 'Author'}</dt>
              <dd className="font-semibold text-[#064E3B] dark:text-[#F5F2EA] mt-0.5">
                {pickLocalized(book.authorName, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAr ? 'تاريخ التأليف' : 'Composition Date'}</span>
              </dt>
              <dd className="font-semibold font-mono-tabular text-[#1C1917] dark:text-[#F5F2EA] mt-0.5">
                {pickLocalized(book.compositionDate, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E]">{isAr ? 'تفاصيل الطبعة' : 'Edition'}</dt>
              <dd className="font-medium text-[#1C1917] dark:text-[#F5F2EA] mt-0.5">
                {pickLocalized(book.editionInfo, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E]">{isAr ? 'المحقق' : 'Editor'}</dt>
              <dd className="font-medium text-[#1C1917] dark:text-[#F5F2EA] mt-0.5">
                {pickLocalized(book.editorName, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E]">{isAr ? 'الناشر' : 'Publisher'}</dt>
              <dd className="font-medium text-[#1C1917] dark:text-[#F5F2EA] mt-0.5">
                {pickLocalized(book.publisher, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-[#57534E] dark:text-[#A8A29E] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isAr ? 'حالة الحقوق' : 'Copyright Status'}</span>
              </dt>
              <dd className="font-medium text-[#B68D40] dark:text-[#E5C76B] mt-0.5">
                {getCopyrightLabel(book.copyrightStatus, lang)}
              </dd>
            </div>
          </dl>

          {/* Description */}
          <div className="space-y-2">
            <h2 className="text-base font-bold text-[#064E3B] dark:text-[#E5C76B]">
              {isAr ? 'نبذة علمية عن الكتاب' : 'Scholarly Description'}
            </h2>
            <p className="text-sm text-[#1C1917] dark:text-[#E7E4DC] leading-relaxed">
              {pickLocalized(book.description, lang)}
            </p>
          </div>

          {/* Author Bio Block */}
          {author && (
            <div className="p-5 rounded-xl border border-[#B68D40]/35 bg-[#FAF8F3] dark:bg-[#0A1813] space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                <UserCheck className="w-4 h-4" />
                <span>
                  {isAr ? 'ترجمة المؤلف الموثقة' : 'Verified Author Biography'} —{' '}
                  {pickLocalized(author.eraLabel, lang)}
                </span>
              </div>
              <p className="text-sm font-bold text-[#064E3B] dark:text-[#F5F2EA]">
                {pickLocalized(author.name, lang)}
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
                {pickLocalized(author.biography, lang)}
              </p>
            </div>
          )}

          {/* Table of Contents (TOC) */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#064E3B] dark:text-[#E5C76B]">
              {isAr ? 'فهرس الكتاب والأبواب' : 'Table of Contents'}
            </h2>
            <div className="divide-y divide-[#E7E4DC] dark:divide-emerald-900/50 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 overflow-hidden">
              {book.toc.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenReader(book.slug, item.startPage)}
                  className="w-full px-4 py-3 text-start flex items-center justify-between gap-4 bg-white dark:bg-[#0D1D17] hover:bg-[#FAF8F3] dark:hover:bg-[#11261E] transition-colors cursor-pointer"
                >
                  <span className="text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F2EA]">
                    {pickLocalized(item.chapterTitle, lang)}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#B68D40] dark:text-[#E5C76B] shrink-0">
                    {isAr ? `ج ${item.volumeNumber} · ص ${item.startPage}` : `Vol. ${item.volumeNumber} · p. ${item.startPage}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Reader Comments Section */}
      <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#B68D40]" />
          <h2 className="text-base font-bold text-[#064E3B] dark:text-[#F5F2EA]">
            {isAr ? `تعليقات القراء والباحثين (${comments.length})` : `Reader Notes & Comments (${comments.length})`}
          </h2>
        </div>

        {user && token ? (
          <form onSubmit={handleSubmitComment} className="space-y-2.5">
            <textarea
              rows={2}
              required
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={isAr ? 'أضف ملاحظة أو استفساراً علمياً حول الكتاب...' : 'Add a scholarly comment about this book...'}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
            />
            <div className="flex items-center justify-between gap-3">
              <button
                type="submit"
                disabled={submittingComment || commentText.trim().length < 3}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-50 cursor-pointer"
              >
                {isAr ? 'نشر التعليق' : 'Post Comment'}
              </button>
              {commentNotice && <p className="text-xs text-[#047857] dark:text-[#6EE7B7]">{commentNotice}</p>}
            </div>
          </form>
        ) : (
          <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
            {isAr
              ? 'سجّل الدخول من قائمة «الإعدادات والحساب» للمشاركة بالتعليق على الكتب.'
              : 'Sign in from Account Settings to post reader comments.'}
          </p>
        )}

        {comments.length > 0 && (
          <div className="space-y-3 pt-2">
            {comments.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-lg border border-[#E7E4DC] dark:border-emerald-900/50 bg-[#FAF8F3] dark:bg-[#0A1813] text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#064E3B] dark:text-[#E5C76B]">{c.authorName}</span>
                  <span className="font-mono-tabular text-[#57534E]">{c.createdAt.slice(0, 10)}</span>
                </div>
                <p className="text-[#1C1917] dark:text-[#F5F2EA] leading-relaxed">{c.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
