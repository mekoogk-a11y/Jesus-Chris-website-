import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileText,
  Film,
  Globe,
  Library,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  EncyclopediaSection,
  KnowledgeEntry,
  PublicUser,
  SupportedLanguage,
} from '../types/knowledge.ts';
import type {
  LibraryBook,
  LibraryCategoryId,
  LibraryCategoryMeta,
  ResearchPaper,
} from '../types/library.ts';
import { isRtlLanguage, pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { getEpistemologyTierLabel } from '../lib/library/labels.ts';
import { ArchivalImage, IslamicArchDivider } from './GeometricMotif.tsx';
import { EvidenceCard } from './EvidenceCard.tsx';
import { DonationsSection } from './DonationsSection.tsx';

interface HomeViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  sections: EncyclopediaSection[];
  entries: KnowledgeEntry[];
  books: LibraryBook[];
  categories: LibraryCategoryMeta[];
  papers: ResearchPaper[];
  user: PublicUser | null;
  onQuickAsk: (query: string) => void;
  onOpenSection: (slug: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenBook: (slug: string) => void;
  onOpenReader: (slug: string, page?: number) => void;
  onOpenLibraryCategory: (cat: LibraryCategoryId) => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
}

export function HomeView({
  lang,
  t,
  sections,
  entries,
  books,
  categories,
  papers,
  user,
  onQuickAsk,
  onOpenSection,
  onNavigateTab,
  onOpenBook,
  onOpenReader,
  onOpenLibraryCategory,
  bookmarkedIds,
  onToggleBookmark,
}: HomeViewProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const isRtl = isRtlLanguage(lang);
  const isAr = lang === 'ar' || lang === 'ur';
  const DirArrow = isRtl ? ArrowLeft : ArrowRight;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim().length >= 2) {
      onQuickAsk(quickQuery.trim());
    } else {
      onNavigateTab('chat');
    }
  };

  const quranHighlights = entries.filter((e) => e.evidenceType === 'quran').slice(0, 2);
  const mostReadBooks = [...books].sort((a, b) => b.readCount - a.readCount).slice(0, 3);
  const scholarlyRefutations = books.filter((b) => b.categoryId === 'A').slice(0, 3);
  const approvedPapers = papers.filter((p) => p.reviewStatus === 'approved').slice(0, 3);
  const maryamSection = sections.find((s) => s.slug.includes('maryam')) || sections[1];

  return (
    <div className="space-y-14" data-testid="home-view">
      {/* Section 3: Site Introduction Hero & Eissa AI Direct Entry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between py-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#B68D40] dark:text-[#E5C76B] mb-3">
              {isAr
                ? 'الموسوعة الإسلامية الرقمية العالمية ومكتبة التراث والبحوث'
                : 'Global Islamic Digital Encyclopedia · Heritage Library & Academic Research Center'}
            </p>
            <h1 className="font-display-editorial text-3xl md:text-5xl font-bold text-[#064E3B] dark:text-[#FAF8F3] leading-tight [text-wrap:balance] max-w-2xl">
              {isAr
                ? 'موقع المسيح عليه السلام: سيرة النبي المبارك ومكتبة العلماء وبحوث مقارنة الأديان'
                : 'Al-Masih (AS) Encyclopedia: Prophetic Heritage, Classical Library & Grounded AI'}
            </h1>
            <p className="mt-4 text-base md:text-lg text-[#57534E] dark:text-[#D6D3CD] leading-relaxed max-w-[65ch]">
              {isAr
                ? 'منصة علمية فاخرة تجمع بين سيرة عيسى ابن مريم ومريم الصديقة عليهما السلام، وأمهات كتب الردود الإسلامية كابن تيمية وابن القيم والهندي، ومساعد عيسى AI المربوط بصفحات الكتب والبحث الموثق.'
                : 'A scholarly Islamic digital sanctuary integrating the verified biography of Isa and Maryam (AS), classic Islamic treatises, a protected digital book reader, and page-cited RAG research via Eissa AI.'}
            </p>

            {/* Quick Grounded Inquiry Bar */}
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-2xl">
              <div className="relative flex-1">
                <label htmlFor="hero-quick-query" className="sr-only">
                  {t.quickQuestionPlaceholder}
                </label>
                <Search className="w-4 h-4 text-[#57534E] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  id="hero-quick-query"
                  data-testid="hero-quick-query"
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t.quickQuestionPlaceholder}
                  className="w-full ps-10 pe-4 py-3 text-sm rounded-xl border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#0D1D17] text-[#1C1917] dark:text-[#F5F2EA] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#064E3B] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#E5C76B]" />
                <span>{isAr ? 'اسأل عيسى AI' : 'Ask Eissa AI'}</span>
                <DirArrow className="w-4 h-4" />
              </button>
            </form>

            {/* Clean Typographic & Editorial Action Row */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('library')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#B68D40] bg-white dark:bg-[#0D1D17] text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#FAF8F3] transition-colors cursor-pointer"
              >
                <Library className="w-4 h-4" />
                <span>{isAr ? 'تصفح المكتبة الإسلامية (A–G)' : 'Browse Library (A–G)'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('research')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#1C1917] dark:text-[#F5F2EA] hover:border-[#064E3B] transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{isAr ? 'مركز البحوث المحكمة' : 'Academic Research Center'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('video')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#064E3B] dark:text-[#6EE7B7] hover:underline cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>{isAr ? 'الفيديو التعريفي' : 'Promo Video'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <ArchivalImage
            src="/src/assets/images/hero_emerald_library_1796642978076.jpg"
            alt={
              isAr
                ? 'مكتبة معمارية إسلامية بزمرد وذهب هادئ ونقوش هندسية دون أي تجسيد بشري'
                : 'Emerald-and-gold Islamic architectural library with intricate geometric latticework'
            }
            caption={
              isAr
                ? 'مكتبة التراث والعمارة الإسلامية · التزام صارم بعدم تجسيد الأنبياء'
                : 'Islamic Heritage Sanctuary · Strictly non-figurative geometric art'
            }
            className="h-full min-h-[290px] lg:min-h-[380px]"
          />
        </div>
      </section>

      {/* Editorial Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#E7E4DC] dark:border-emerald-900/60 rounded-xl bg-white dark:bg-[#0D1D17] divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[#E7E4DC] dark:divide-emerald-900/60">
        <div className="p-5">
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {isAr ? 'مصنفات المكتبة الإسلامية' : 'Islamic Library Books'}
          </p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#064E3B] dark:text-[#6EE7B7]">
            {books.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {isAr ? 'التصنيفات العلمية' : 'Academic Categories'}
          </p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
            A – G ({categories.length})
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {isAr ? 'البحوث المحكمة والمنشورة' : 'Peer-Reviewed Papers'}
          </p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#064E3B] dark:text-[#F5F2EA]">
            {papers.filter((p) => p.reviewStatus === 'approved').length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            {isAr ? 'الطبقات المعرفية المفصولة' : 'Epistemological Tiers'}
          </p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
            5
          </p>
        </div>
      </section>

      {/* Section 4: Featured "عيسى عليه السلام في القرآن الكريم" */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B] mb-1">
              {isAr ? 'الطبقة الأولى · المصادر الأصلية القطعية' : 'Tier 1 · Definitive Quranic Revelation'}
            </p>
            <h2 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
              {isAr ? 'عيسى عليه السلام في القرآن الكريم' : 'Isa (Jesus), Peace Be Upon Him, in the Holy Quran'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('quran')}
            className="text-xs sm:text-sm font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
          >
            {isAr ? 'تصفح مكتبة القرآن والتفسير' : 'Explore Quran & Tafsir'}
          </button>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {quranHighlights.map((entry) => (
            <EvidenceCard
              key={entry.id}
              entry={entry}
              lang={lang}
              t={t}
              isBookmarked={bookmarkedIds.has(entry.id)}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </div>
      </section>

      {/* Section 5: Direct Entry to عيسى AI Workflows */}
      <section className="rounded-xl border border-[#B68D40]/45 bg-[#022C22] text-[#FAF8F3] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#E5C76B]">
            {isAr ? 'عيسى AI · تكامل RAG مع المكتبة + بحث Google' : 'Eissa AI · Book-Page RAG & Live Grounding'}
          </p>
          <h2 className="font-display-editorial text-2xl sm:text-3xl font-bold">
            {isAr
              ? 'ابحث واسأل عيسى AI بإحالة مباشرة إلى الكتاب والمجلد والصفحة'
              : 'Consult Eissa AI with Direct Volume & Page Citations into the Reader'}
          </h2>
          <p className="text-xs sm:text-sm text-[#D6D3CD] leading-relaxed">
            {isAr
              ? 'يفصل عيسى AI تلقائياً بين المصادر الأصلية، الشروح، الدراسات الحديثة، الأبحاث غير المحكمة، ومساهمات القراء، مع فتح الصفحة المقتبسة داخل قارئ الموقع.'
              : 'Eissa AI cleanly separates all 5 epistemological tiers and provides deep links straight to the cited book page inside our Reader.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('chat')}
            className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold rounded-xl bg-[#B68D40] hover:bg-[#9E7832] text-white cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isAr ? 'فتح عيسى AI' : 'Open Eissa AI'}</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAsk(isAr ? 'قارن بين آراء المفسرين والمؤرخين حول مسألة الصلب والرفع مع الإحالة للكتب' : 'Compare Islamic Tafsir and historical views on crucifixion & ascension with book citations')}
            className="inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium rounded-xl border border-emerald-700 bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
          >
            <Scale className="w-4 h-4 text-[#E5C76B]" />
            <span>{isAr ? 'مقارنة آراء علمية' : 'Compare Views'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('comparative')}
            className="inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium rounded-xl border border-emerald-700 hover:border-[#E5C76B] text-[#FAF8F3] cursor-pointer"
          >
            <Globe className="w-4 h-4 text-[#E5C76B]" />
            <span>{isAr ? 'المقارنة العقدية' : 'Comparative Creed'}</span>
          </button>
        </div>
      </section>

      {/* Section 6: Most-Read Books */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B] mb-1">
              {isAr ? 'الأكثر مطالعة وبحثاً' : 'Most-Read Scholarly Editions'}
            </p>
            <h2 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
              {isAr ? 'الكتب الأكثر قراءة في المكتبة' : 'Most-Read Books in the Library'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('library')}
            className="text-xs sm:text-sm font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
          >
            {isAr ? 'عرض جميع الكتب' : 'View All Books'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {mostReadBooks.map((book) => {
            const tierMeta = getEpistemologyTierLabel(book.epistemologyTier, lang);
            return (
              <article
                key={book.id}
                className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] overflow-hidden flex flex-col justify-between hover:border-[#B68D40] transition-colors"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.slug)}
                    className="w-full block aspect-[16/10] bg-[#022C22] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={book.coverImage}
                      alt={pickLocalized(book.title, lang)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="p-5 space-y-2">
                    <p className={`text-[11px] font-semibold ${tierMeta.badgeTone}`}>
                      {tierMeta.label}
                    </p>
                    <h3 className="font-display-editorial text-lg font-bold text-[#064E3B] dark:text-[#FAF8F3]">
                      {pickLocalized(book.title, lang)}
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
                      {pickLocalized(book.authorName, lang)}
                    </p>
                  </div>
                </div>
                <div className="px-5 py-3.5 border-t border-[#E7E4DC] dark:border-emerald-900/50 flex items-center justify-between text-xs">
                  <span className="font-mono-tabular text-[#57534E] dark:text-[#A8A29E]">
                    {book.readCount.toLocaleString(isAr ? 'ar-EG' : 'en-US')} {isAr ? 'قراءة' : 'reads'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenReader(book.slug, 1)}
                    className="inline-flex items-center gap-1 font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فتح في القارئ' : 'Open Reader'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 8 & 9: موسوعة مريم عليها السلام + الردود العلمية */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* موسوعة مريم عليها السلام */}
        <div className="lg:col-span-5 rounded-xl border border-[#B68D40]/40 bg-white dark:bg-[#0D1D17] p-6 sm:p-7 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
              {isAr ? 'موسوعة متخصصة' : 'Dedicated Monograph'}
            </p>
            <h2 className="font-display-editorial text-2xl sm:text-3xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
              {isAr ? 'موسوعة مريم عليها السلام' : 'Encyclopedia of Maryam (AS)'}
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
              {maryamSection
                ? pickLocalized(maryamSection.overview, lang)
                : isAr
                ? 'دراسة موثقة لاصطفاء مريم الصديقة ابنة عمران عليها السلام، وتكريمها في القرآن والتفسير المعتبر.'
                : 'Documented study of the election, purity, and high rank of Maryam (AS) in Quran and Tafsir.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenSection('maryam-the-truthful')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white cursor-pointer"
            >
              <span>{isAr ? 'قراءة قسم مريم عليها السلام' : 'Open Maryam Section'}</span>
              <DirArrow className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onOpenReader('isa-creed-quran-sunnah', 1)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#E5C76B] cursor-pointer"
            >
              {isAr ? 'فصل الاصطفاء في الكتاب' : 'Read Book Chapter'}
            </button>
          </div>
        </div>

        {/* الردود العلمية */}
        <div className="lg:col-span-7 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                {isAr ? 'القسم أ · أمهات التراث العلمي' : 'Category A · Classical Treatises'}
              </p>
              <h2 className="font-display-editorial text-2xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
                {isAr ? 'الردود العلمية الكبرى لعلماء الإسلام' : 'Great Scholarly Refutations'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenLibraryCategory('A')}
              className="text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
            >
              {isAr ? 'القسم (A)' : 'Category A'}
            </button>
          </div>

          <div className="divide-y divide-[#E7E4DC] dark:divide-emerald-900/50">
            {scholarlyRefutations.map((book) => (
              <div key={book.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenBook(book.slug)}
                    className="text-sm font-bold text-[#064E3B] dark:text-[#F5F2EA] hover:text-[#B68D40] cursor-pointer text-start"
                  >
                    {pickLocalized(book.title, lang)}
                  </button>
                  <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
                    {pickLocalized(book.authorName, lang)} · {pickLocalized(book.compositionDate, lang)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenReader(book.slug, 1)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#B68D40]/50 text-[#064E3B] dark:text-[#E5C76B] cursor-pointer shrink-0"
                >
                  {isAr ? 'اقرأ الآن' : 'Read'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: Latest Academic Research */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B] mb-1">
              {isAr ? 'أبحاث محكمة ومجلات علمية' : 'Peer-Reviewed Academic Research'}
            </p>
            <h2 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
              {isAr ? 'أحدث البحوث في المركز الأكاديمي' : 'Latest Research Papers'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('research')}
            className="text-xs sm:text-sm font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
          >
            {isAr ? 'دخول مركز البحوث' : 'Enter Research Center'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {approvedPapers.map((paper) => (
            <article
              key={paper.id}
              className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-5 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
                  {paper.publishedDate} · {paper.researcherName}
                </p>
                <h3 className="text-base font-bold text-[#064E3B] dark:text-[#FAF8F3] leading-snug">
                  {pickLocalized(paper.title, lang)}
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] line-clamp-3 leading-relaxed">
                  {pickLocalized(paper.abstract, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('research')}
                className="text-xs font-semibold text-[#064E3B] dark:text-[#6EE7B7] hover:underline text-start cursor-pointer"
              >
                {isAr ? 'قراءة البحث والمراجع ←' : 'Read Paper & References →'}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Section 10: Digital Library Categories A–G Showcase */}
      <section className="space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B] mb-1">
            {isAr ? 'أقسام المكتبة الرقمية السبعة' : 'Seven Specialized Library Divisions'}
          </p>
          <h2 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#FAF8F3]">
            {isAr ? 'أقسام المكتبة الإسلامية (A – G)' : 'Digital Library Showcase (A–G)'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onOpenLibraryCategory(cat.id)}
              className="text-start p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] hover:border-[#B68D40] transition-colors cursor-pointer space-y-2"
            >
              <span className="text-xs font-mono-tabular font-bold text-[#B68D40] dark:text-[#E5C76B]">
                {isAr ? `التصنيف ${cat.id}` : `Section ${cat.id}`}
              </span>
              <h3 className="text-sm font-bold text-[#064E3B] dark:text-[#FAF8F3]">
                {pickLocalized(cat.title, lang)}
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] line-clamp-2 leading-relaxed">
                {pickLocalized(cat.description, lang)}
              </p>
            </button>
          ))}
        </div>
      </section>

      <IslamicArchDivider label={t.sectionsHeading} />

      {/* 12 Scientific Encyclopedia Modules Grid */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display-editorial text-2xl md:text-3xl font-semibold text-[#064E3B] dark:text-[#FAF8F3]">
              {t.sectionsHeading}
            </h2>
            <p className="mt-1 text-sm text-[#57534E] dark:text-[#D6D3CD] max-w-2xl">
              {t.sectionsSubheading}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('story')}
            className="text-sm font-medium text-[#064E3B] dark:text-[#E5C76B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.viewDetails}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => onOpenSection(section.slug)}
              className="text-start p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] hover:border-[#B68D40] transition-colors flex flex-col justify-between cursor-pointer"
            >
              <div>
                <p className="text-xs font-mono-tabular text-[#B68D40] dark:text-[#E5C76B] mb-1.5">
                  {String(section.id).padStart(2, '0')}
                </p>
                <h3 className="text-base font-semibold text-[#064E3B] dark:text-[#F5F2EA] leading-snug">
                  {pickLocalized(section.title, lang)}
                </h3>
                <p className="mt-2 text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed line-clamp-2">
                  {pickLocalized(section.subtitle, lang)}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#064E3B] dark:text-[#6EE7B7]">
                <span>{t.viewDetails}</span>
                <DirArrow className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Section 11: Voluntary Support / Bank of Khartoum Banner (2813955) */}
      <DonationsSection
        lang={lang}
        user={user}
        compact
        onNavigateFull={() => onNavigateTab('donate')}
      />
    </div>
  );
}
