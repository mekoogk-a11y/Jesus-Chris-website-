import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Film, Globe, Search, Sparkles } from 'lucide-react';
import type {
  EncyclopediaSection,
  KnowledgeEntry,
  PublicUser,
  SupportedLanguage,
} from '../types/knowledge.ts';
import { isRtlLanguage, pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { ArchivalImage, HairlineGeometricDivider } from './GeometricMotif.tsx';
import { EvidenceCard } from './EvidenceCard.tsx';
import { DonationsSection } from './DonationsSection.tsx';

interface HomeViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  sections: EncyclopediaSection[];
  entries: KnowledgeEntry[];
  user: PublicUser | null;
  onQuickAsk: (query: string) => void;
  onOpenSection: (slug: string) => void;
  onNavigateTab: (tab: string) => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
}

export function HomeView({
  lang,
  t,
  sections,
  entries,
  user,
  onQuickAsk,
  onOpenSection,
  onNavigateTab,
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

  const featuredEntries = entries.slice(0, 3);
  const quranCount = entries.filter((e) => e.evidenceType === 'quran').length;
  const hadithTafsirCount = entries.filter(
    (e) => e.evidenceType === 'hadith' || e.evidenceType === 'tafsir'
  ).length;
  const historyPaulCount = entries.filter(
    (e) => e.evidenceType === 'history' || e.evidenceType === 'paul' || e.evidenceType === 'comparative'
  ).length;

  return (
    <div className="space-y-12">
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between py-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#B8860B] dark:text-[#E7C86B] mb-3">
              {t.heroEyebrow}
            </p>
            <h1 className="font-display-editorial text-3xl md:text-5xl font-bold text-[#0F294A] dark:text-[#F1F4FA] leading-tight [text-wrap:balance] max-w-2xl">
              {t.heroTitle}
            </h1>
            <p className="mt-4 text-base md:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-[65ch]">
              {t.heroLead}
            </p>

            {/* Quick Grounded Inquiry Form */}
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-2xl">
              <div className="relative flex-1">
                <label htmlFor="hero-quick-query" className="sr-only">
                  {t.quickQuestionPlaceholder}
                </label>
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  id="hero-quick-query"
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t.quickQuestionPlaceholder}
                  className="w-full ps-10 pe-4 py-3 text-sm rounded-xl border border-slate-300 dark:border-[#2A426B] bg-white dark:bg-[#111E33] text-[#0F1B2E] dark:text-[#F1F4FA] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#0F294A] hover:bg-[#143461] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#E7C86B]" />
                <span>{t.quickQuestionSubmit}</span>
                <DirArrow className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigateTab('chat')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#C9A227]/60 bg-[#FAF6EA] dark:bg-[#162742] text-[#0F294A] dark:text-[#E7C86B] hover:border-[#C9A227] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>{isAr ? 'محادثة بالبحث الحي في Google' : 'Live Google Grounded Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('story')}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-[#2A426B] text-[#0F294A] dark:text-slate-200 hover:bg-[#F2F3F7] dark:hover:bg-[#162742] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.heroSecondaryBtn}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('donate')}
                className="text-xs sm:text-sm font-semibold text-[#B8860B] dark:text-[#E7C86B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAr ? 'ساهم في تطوير موقع المسيح عليه السلام' : 'Support Al-Masih (AS) Website'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('video')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0F294A] dark:text-[#9EC2F0] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>{isAr ? 'شاهد ونزّل الفيديو التعريفي' : 'Watch & Download Promo Video'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <ArchivalImage
            src="/src/assets/images/hero_islamic_library_1796624028466.jpg"
            alt={
              isAr
                ? 'مكتبة معمارية مضاءة بنقوش هندسية دون أي تصوير بشري'
                : 'Illuminated scholarly architectural alcove with geometric arabesque latticework'
            }
            caption={
              isAr
                ? 'أرشيف موقع المسيح عليه السلام المعرفي · منهجية علمية غير تصويرية'
                : 'Al-Masih (AS) Scholarly Archive · Non-figurative academic standard'
            }
            className="h-full min-h-[280px] lg:min-h-[360px]"
          />
        </div>
      </section>

      {/* 4-Column Tabular Knowledge Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-[#243B61] rounded-xl bg-white dark:bg-[#111E33] divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-slate-200 dark:divide-[#243B61]">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.sectionsHeading}</p>
          <p className="mt-1 text-2xl font-semibold font-mono-tabular text-[#0F294A] dark:text-[#F1F4FA]">
            {sections.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.evidenceQuran}</p>
          <p className="mt-1 text-2xl font-semibold font-mono-tabular text-[#0F294A] dark:text-[#9EC2F0]">
            {quranCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.evidenceHadith} / {t.evidenceTafsir}
          </p>
          <p className="mt-1 text-2xl font-semibold font-mono-tabular text-[#0F294A] dark:text-[#F1F4FA]">
            {hadithTafsirCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr ? 'الكتاب المقدس والتاريخ والمقارنة' : 'Scripture, History & Comparative'}
          </p>
          <p className="mt-1 text-2xl font-semibold font-mono-tabular text-[#B8860B] dark:text-[#E7C86B]">
            {historyPaulCount}
          </p>
        </div>
      </section>

      {/* Voluntary Support / Bank of Khartoum Banner */}
      <DonationsSection
        lang={lang}
        user={user}
        compact
        onNavigateFull={() => onNavigateTab('donate')}
      />

      <HairlineGeometricDivider />

      {/* 12 Scientific Modules Grid */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display-editorial text-2xl md:text-3xl font-semibold text-[#0F294A] dark:text-[#F1F4FA]">
              {t.sectionsHeading}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {t.sectionsSubheading}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('story')}
            className="text-sm font-medium text-[#0F294A] dark:text-[#E7C86B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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
              className="text-start p-5 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] hover:border-[#C9A227] transition-colors flex flex-col justify-between cursor-pointer"
            >
              <div>
                <p className="text-xs font-mono-tabular text-[#B8860B] dark:text-[#E7C86B] mb-1.5">
                  {String(section.id).padStart(2, '0')}
                </p>
                <h3 className="text-base font-semibold text-[#0F294A] dark:text-[#F1F4FA] leading-snug">
                  {pickLocalized(section.title, lang)}
                </h3>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {pickLocalized(section.subtitle, lang)}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#0F294A] dark:text-[#9EC2F0]">
                <span>{t.viewDetails}</span>
                <DirArrow className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Verified Evidence */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <h2 className="font-display-editorial text-2xl md:text-3xl font-semibold text-[#0F294A] dark:text-[#F1F4FA]">
            {t.featuredEvidenceHeading}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('quran')}
            className="text-sm font-medium text-[#0F294A] dark:text-[#E7C86B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.tabQuranTafsir}
          </button>
        </div>
        <div className="space-y-4">
          {featuredEntries.map((entry) => (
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
    </div>
  );
}
