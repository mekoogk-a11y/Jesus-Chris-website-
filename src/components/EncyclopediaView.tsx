import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { EncyclopediaSection, KnowledgeEntry, SupportedLanguage } from '../types/knowledge.ts';
import { isRtlLanguage, pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { ArchivalImage } from './GeometricMotif.tsx';
import { EvidenceCard } from './EvidenceCard.tsx';

interface EncyclopediaViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  sections: EncyclopediaSection[];
  entries: KnowledgeEntry[];
  activeSlug: string;
  onSelectSlug: (slug: string) => void;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
}

export function EncyclopediaView({
  lang,
  t,
  sections,
  entries,
  activeSlug,
  onSelectSlug,
  bookmarkedIds,
  onToggleBookmark,
}: EncyclopediaViewProps) {
  const currentIndex = Math.max(
    0,
    sections.findIndex((s) => s.slug === activeSlug)
  );
  const current = sections[currentIndex] || sections[0];
  const prevSection = currentIndex > 0 ? sections[currentIndex - 1] : null;
  const nextSection = currentIndex < sections.length - 1 ? sections[currentIndex + 1] : null;
  const isRtl = isRtlLanguage(lang);

  const sectionEntries = entries.filter(
    (e) => e.sectionSlug === current.slug || current.primaryEvidenceIds.includes(e.id)
  );

  const keyPoints = lang === 'ar' || lang === 'ur' ? current.keyPoints.ar : current.keyPoints.en;

  const navigateChapter = (slug: string) => {
    onSelectSlug(slug);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Chapter Index */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="p-4 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15]">
          <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100 mb-3">
            {t.sectionsHeading}
          </h2>
          <nav aria-label={t.sectionsHeading} className="space-y-1">
            {sections.map((sec) => {
              const isSelected = sec.slug === current.slug;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => navigateChapter(sec.slug)}
                  className={`w-full text-start px-3 py-2.5 rounded-md text-xs transition-colors flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#064E3B] text-white font-medium'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-emerald-950/60'
                  }`}
                >
                  <span className="font-mono-tabular opacity-75 shrink-0">
                    {String(sec.id).padStart(2, '0')}
                  </span>
                  <span className="leading-snug">{pickLocalized(sec.title, lang)}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <ArchivalImage
          src="/src/assets/images/jerusalem_olive_arch_1796624028264.jpg"
          alt={
            lang === 'ar'
              ? 'أقواس حجرية مقدسية وأشجار زيتون عتيقة في ضوء الصباح'
              : 'Historic Jerusalem limestone arches framing ancient olive branches'
          }
          caption={
            lang === 'ar'
              ? 'العمارة المقدسية وأرض الرسالات السماوية'
              : 'Historic Jerusalem limestone courtyard · Non-figurative heritage archive'
          }
          className="h-56"
        />
      </aside>

      {/* Main Chapter Reading Canvas */}
      <div className="lg:col-span-8 space-y-6">
        <article className="p-6 md:p-8 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15]">
          <p className="text-xs font-mono-tabular text-[#8A6320] dark:text-[#D4AF37] mb-2">
            {String(current.id).padStart(2, '0')} / {String(sections.length).padStart(2, '0')}
          </p>
          <h1 className="font-display-editorial text-2xl md:text-4xl font-bold text-stone-900 dark:text-stone-50 leading-tight">
            {pickLocalized(current.title, lang)}
          </h1>
          <p className="mt-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">
            {pickLocalized(current.subtitle, lang)}
          </p>

          <div className="my-6 h-px bg-stone-200 dark:bg-emerald-900/60" />

          <p className="text-base text-stone-800 dark:text-stone-200 leading-relaxed max-w-[70ch]">
            {pickLocalized(current.overview, lang)}
          </p>

          <div className="mt-6 pt-5 border-t border-stone-200 dark:border-emerald-900/60">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 mb-3">
              {lang === 'ar' ? 'المحاور العلمية الموثقة' : 'Key Verified Pillars'}
            </h3>
            <ul className="space-y-2.5 text-sm text-stone-700 dark:text-stone-300">
              {keyPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs text-emerald-800 dark:text-emerald-300 mt-0.5 shrink-0">
                    {String(i + 1).padStart(2, '0')}.
                  </span>
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            {t.featuredEvidenceHeading} ({sectionEntries.length})
          </h2>
          {sectionEntries.map((entry) => (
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

        {/* Previous / Next Chapter Stepper */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل بين الفصول' : 'Chapter Navigation'}
          className="pt-4 border-t border-stone-200 dark:border-emerald-900/60 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            {prevSection && (
              <button
                type="button"
                onClick={() => navigateChapter(prevSection.slug)}
                className="w-full p-4 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] hover:border-emerald-700 text-start transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-1">
                  {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                  <span>{lang === 'ar' ? 'القسم السابق' : 'Previous Chapter'}</span>
                </span>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 line-clamp-1">
                  {String(prevSection.id).padStart(2, '0')} · {pickLocalized(prevSection.title, lang)}
                </p>
              </button>
            )}
          </div>

          <div>
            {nextSection && (
              <button
                type="button"
                onClick={() => navigateChapter(nextSection.slug)}
                className="w-full p-4 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] hover:border-emerald-700 text-end transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-1">
                  <span>{lang === 'ar' ? 'القسم التالي' : 'Next Chapter'}</span>
                  {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </span>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 line-clamp-1">
                  {String(nextSection.id).padStart(2, '0')} · {pickLocalized(nextSection.title, lang)}
                </p>
              </button>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
