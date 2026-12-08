import { useMemo, useState } from 'react';
import { BookOpen, Download, Lock, Search } from 'lucide-react';
import type { SupportedLanguage } from '../types/knowledge.ts';
import type {
  EpistemologyTier,
  LibraryBook,
  LibraryCategoryId,
  LibraryCategoryMeta,
} from '../types/library.ts';
import { pickLocalized } from '../lib/i18n/translations.ts';
import {
  getCategoryShortCode,
  getCopyrightLabel,
  getEpistemologyTierLabel,
  isArabicLocale,
} from '../lib/library/labels.ts';
import { IslamicArchDivider } from './GeometricMotif.tsx';

interface IslamicLibraryViewProps {
  lang: SupportedLanguage;
  categories: LibraryCategoryMeta[];
  books: LibraryBook[];
  initialCategory?: LibraryCategoryId | 'ALL';
  onOpenBook: (slug: string) => void;
  onOpenReader: (slug: string, page?: number) => void;
}

const EPISTEMOLOGY_TIERS: EpistemologyTier[] = [
  'primary_sources',
  'commentaries',
  'modern_studies',
  'unrefereed_research',
  'user_contributions',
];

export function IslamicLibraryView({
  lang,
  categories,
  books,
  initialCategory = 'ALL',
  onOpenBook,
  onOpenReader,
}: IslamicLibraryViewProps) {
  const isAr = isArabicLocale(lang);
  const [selectedCat, setSelectedCat] = useState<LibraryCategoryId | 'ALL'>(initialCategory);
  const [selectedTier, setSelectedTier] = useState<EpistemologyTier | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedCat !== 'ALL' && b.categoryId !== selectedCat) return false;
      if (selectedTier !== 'ALL' && b.epistemologyTier !== selectedTier) return false;
      if (!q) return true;
      const haystack = `${b.title.ar} ${b.title.en} ${b.authorName.ar} ${b.authorName.en} ${b.description.ar} ${b.keywords.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [books, selectedCat, selectedTier, query]);

  return (
    <div className="space-y-8" data-testid="islamic-library-view">
      {/* Header Banner */}
      <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-[#B68D40] dark:text-[#E5C76B]">
            {isAr
              ? 'الأقسام العلمية (A – G) · التوثيق المنهجي وفصل الطبقات المعرفية'
              : 'Categories A–G · Verified Heritage & Academic Collection'}
          </p>
          <h1 className="font-display-editorial text-2xl sm:text-4xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
            {isAr
              ? 'المكتبة الإسلامية للردود والبحوث'
              : 'Islamic Digital Library for Apologetics & Research'}
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] max-w-3xl leading-relaxed">
            {isAr
              ? 'تضم أمهات مصنفات علماء الإسلام مثل الجواب الصحيح لابن تيمية وهداية الحيارى لابن القيم وإظهار الحق للهندي، إلى جانب دراسات مقارنة الأديان والأناجيل والمخطوطات.'
              : 'Houses classical treatises by Ibn Taymiyyah, Ibn al-Qayyim, Rahmatullah al-Hindi, and Ibn Hazm alongside comparative scripture, manuscript studies, and modern academic research.'}
          </p>
        </div>

        {/* Search + Epistemology Tier Filter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-7 relative">
            <label htmlFor="library-search-input" className="sr-only">
              {isAr ? 'ابحث في الكتب والمؤلفين' : 'Search books and authors'}
            </label>
            <Search className="w-4 h-4 text-[#57534E] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              id="library-search-input"
              data-testid="library-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث بعنوان الكتاب، اسم المؤلف (ابن تيمية، ابن القيم، الهندي...)، أو الموضوع...'
                  : 'Search by title, scholar (Ibn Taymiyyah, Ibn al-Qayyim, al-Hindi...), or topic...'
              }
              className="w-full ps-10 pe-4 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
            />
          </div>

          <div className="md:col-span-5">
            <label htmlFor="library-tier-filter" className="sr-only">
              {isAr ? 'تصنيف الطبقة المعرفية' : 'Epistemological Tier'}
            </label>
            <select
              id="library-tier-filter"
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value as EpistemologyTier | 'ALL')}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA] cursor-pointer"
            >
              <option value="ALL">
                {isAr ? 'جميع الطبقات المعرفية (1–5)' : 'All Epistemological Tiers (1–5)'}
              </option>
              {EPISTEMOLOGY_TIERS.map((tier) => (
                <option key={tier} value={tier}>
                  {getEpistemologyTierLabel(tier, lang).label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Categories A-G Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1" role="tablist" aria-label={isAr ? 'أقسام المكتبة A إلى G' : 'Library Categories A-G'}>
          <button
            type="button"
            onClick={() => setSelectedCat('ALL')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              selectedCat === 'ALL'
                ? 'bg-[#064E3B] text-white border-[#064E3B]'
                : 'border-[#E7E4DC] dark:border-emerald-900 bg-[#FAF8F3] dark:bg-[#0A1813] text-[#1C1917] dark:text-[#D6D3CD] hover:border-[#B68D40]'
            }`}
          >
            {isAr ? `الكل (${books.length})` : `All (${books.length})`}
          </button>
          {categories.map((cat) => {
            const count = books.filter((b) => b.categoryId === cat.id).length;
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`cat-filter-${cat.id}`}
                onClick={() => setSelectedCat(cat.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#064E3B] text-white border-[#064E3B]'
                    : 'border-[#E7E4DC] dark:border-emerald-900 bg-[#FAF8F3] dark:bg-[#0A1813] text-[#1C1917] dark:text-[#D6D3CD] hover:border-[#B68D40]'
                }`}
              >
                <span>{cat.id}: {pickLocalized(cat.title, lang)}</span>
                <span className="ms-1.5 font-mono-tabular opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Books Grid */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-10 text-center space-y-2">
          <p className="text-base font-semibold text-[#064E3B] dark:text-[#F5F2EA]">
            {isAr ? 'لا توجد كتب مطابقة للبحث الحالي' : 'No matching books found'}
          </p>
          <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
            {isAr ? 'جرّب اختيار تصنيف آخر أو إزالة كلمة البحث.' : 'Try clearing filters or changing the search keyword.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => {
            const tierMeta = getEpistemologyTierLabel(book.epistemologyTier, lang);
            return (
              <article
                key={book.id}
                data-testid={`book-card-${book.slug}`}
                className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] overflow-hidden flex flex-col justify-between transition-colors hover:border-[#B68D40]"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.slug)}
                    className="w-full block text-start cursor-pointer group"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#022C22]">
                      <img
                        src={book.coverImage}
                        alt={pickLocalized(book.title, lang)}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                  </button>

                  <div className="p-5 space-y-3">
                    {/* Clean unboxed typographic metadata line */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                      <span className="text-[#B68D40] dark:text-[#E5C76B] font-semibold">
                        {getCategoryShortCode(book.categoryId, lang)}
                      </span>
                      <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
                      <span className={tierMeta.badgeTone}>{tierMeta.label}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenBook(book.slug)}
                      className="text-start cursor-pointer block"
                    >
                      <h2 className="font-display-editorial text-xl font-bold text-[#064E3B] dark:text-[#F5F2EA] hover:text-[#B68D40] transition-colors leading-snug">
                        {pickLocalized(book.title, lang)}
                      </h2>
                    </button>

                    <p className="text-xs font-medium text-[#57534E] dark:text-[#D6D3CD]">
                      {pickLocalized(book.authorName, lang)} ·{' '}
                      <span className="font-mono-tabular">{pickLocalized(book.compositionDate, lang)}</span>
                    </p>

                    <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed line-clamp-3">
                      {pickLocalized(book.description, lang)}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-[#E7E4DC] dark:border-emerald-900/50 bg-[#FAF8F3]/70 dark:bg-[#0A1813] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {!book.downloadAllowed && (
                      <span
                        title={getCopyrightLabel(book.copyrightStatus, lang)}
                        className="inline-flex items-center gap-1 text-[#B68D40] dark:text-[#E5C76B]"
                      >
                        <Lock className="w-3 h-3" />
                        <span>{isAr ? 'قراءة فقط' : 'Read-Only'}</span>
                      </span>
                    )}
                    {book.downloadAllowed && (
                      <span className="inline-flex items-center gap-1 text-[#047857] dark:text-[#6EE7B7]">
                        <Download className="w-3 h-3" />
                        <span>{isAr ? 'مفتوح' : 'Open'}</span>
                      </span>
                    )}
                    <span className="font-mono-tabular">
                      · {book.readCount.toLocaleString(isAr ? 'ar-EG' : 'en-US')}{' '}
                      {isAr ? 'قراءة' : 'reads'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBook(book.slug)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#E5C76B] hover:border-[#B68D40] cursor-pointer"
                    >
                      {isAr ? 'التفاصيل' : 'Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReader(book.slug, 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{isAr ? 'اقرأ' : 'Read'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <IslamicArchDivider
        label={isAr ? 'ضوابط النشر العلمي وحماية الحقوق الفكرية' : 'Academic Citation & Copyright Charter'}
      />

      <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs leading-relaxed text-[#57534E] dark:text-[#D6D3CD]">
        <div>
          <p className="font-semibold text-[#064E3B] dark:text-[#E5C76B] mb-1">
            {isAr ? '1. الكتب التراثية المفتوحة' : '1. Open Heritage Editions'}
          </p>
          <p>
            {isAr
              ? 'يتاح تحميل ملفات الكتب التراثية المفتوحة مع حفظ بيانات التحقيق والطبعة والصفحات.'
              : 'Public-domain heritage editions are downloadable with full critical edition attribution.'}
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#064E3B] dark:text-[#E5C76B] mb-1">
            {isAr ? '2. حماية حقوق النشر المعاصرة' : '2. Copyright-Protected Works'}
          </p>
          <p>
            {isAr
              ? 'الكتب المحمية أو المرخصة للقراءة الداخلية متاحة للتصفح عبر القارئ الرقمي فقط ويُمنع تنزيلها برمجياً.'
              : 'Copyrighted and read-only licensed books can be read inside our protected reader and cannot be downloaded.'}
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#064E3B] dark:text-[#E5C76B] mb-1">
            {isAr ? '3. الربط الذكي مع عيسى AI' : '3. Eissa AI Page-Level RAG'}
          </p>
          <p>
            {isAr
              ? 'كل فقرة يستشهد بها عيسى AI تُرجِع رقم المجلد والصفحة مع رابط مباشر لفتح الصفحة داخل القارئ.'
              : 'Every passage cited by Eissa AI includes exact volume/page references and opens straight into the Book Reader.'}
          </p>
        </div>
      </section>
    </div>
  );
}
