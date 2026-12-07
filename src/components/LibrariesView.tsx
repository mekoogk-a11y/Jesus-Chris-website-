import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type {
  EncyclopediaSection,
  EvidenceType,
  KnowledgeEntry,
  SupportedLanguage,
} from '../types/knowledge.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { normalizeArabicAndText } from '../lib/agents/searchScoring.ts';
import { ArchivalImage } from './GeometricMotif.tsx';
import { EvidenceCard } from './EvidenceCard.tsx';

interface LibrariesViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  sections: EncyclopediaSection[];
  entries: KnowledgeEntry[];
  mode: 'quran' | 'hadith' | 'paul';
  bookmarkedIds: Set<string>;
  onToggleBookmark: (entryId: string) => void;
}

export function LibrariesView({
  lang,
  t,
  sections,
  entries,
  mode,
  bookmarkedIds,
  onToggleBookmark,
}: LibrariesViewProps) {
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState<'all' | EvidenceType>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');

  const allowedTypes: EvidenceType[] =
    mode === 'quran'
      ? ['quran', 'tafsir']
      : mode === 'hadith'
      ? ['hadith']
      : ['paul', 'history'];

  const filtered = useMemo(() => {
    const norm = normalizeArabicAndText(search);
    return entries.filter((entry) => {
      if (!allowedTypes.includes(entry.evidenceType)) return false;
      if (subFilter !== 'all' && entry.evidenceType !== subFilter) return false;
      if (sectionFilter !== 'all' && entry.sectionSlug !== sectionFilter) return false;
      if (!norm) return true;
      const bag = normalizeArabicAndText(
        [
          pickLocalized(entry.title, lang),
          pickLocalized(entry.summary, lang),
          entry.arabicOriginal || '',
          entry.surahName || '',
          entry.tafsirBook || '',
          entry.mufassir || '',
          entry.hadithCollection || '',
          entry.hadithNumber || '',
          entry.historicalAuthor || '',
          entry.keywords.join(' '),
        ].join(' ')
      );
      return bag.includes(norm);
    });
  }, [entries, allowedTypes, subFilter, sectionFilter, search, lang]);

  const resetFilters = () => {
    setSearch('');
    setSubFilter('all');
    setSectionFilter('all');
  };

  const title =
    mode === 'quran'
      ? t.tabQuranTafsir
      : mode === 'hadith'
      ? t.tabHadith
      : t.tabPaulHistory;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 p-6 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] flex flex-col justify-between">
          <div>
            <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-50">
              {title}
            </h1>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-2xl">
              {mode === 'quran'
                ? lang === 'ar'
                  ? 'عرض النصوص القرآنية برواية حفص مع التراجم المعتمدة بذكر المترجم وكتب التفسير المعتبرة بالجزء والصفحة.'
                  : 'Quranic verses preserved in original Arabic with attributed human translations and classical Tafsir citations.'
                : mode === 'hadith'
                ? lang === 'ar'
                  ? 'الأحاديث النبوية المخرّجة من الصحيحين مع اسم الراوي ورقم الحديث ودرجة صحته.'
                  : 'Authenticated Hadiths with narrator, collection, exact number, and verification grading.'
                : lang === 'ar'
                ? 'دراسة علمية تاريخية لسيرة بولس الطرسوسي ورسائله ومجمع أورشليم وتاريخ الفرق والمجامع المسيحية.'
                : 'Historical study of Paul of Tarsus, his epistles, the Jerusalem dispute, and early Christian councils.'}
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <label htmlFor="library-search-input" className="sr-only">
                  {t.searchPlaceholder}
                </label>
                <Search className="w-4 h-4 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  id="library-search-input"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full ps-10 pe-4 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-emerald-800 bg-stone-50 dark:bg-[#0A1410] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="sm:w-64 shrink-0">
                <label htmlFor="library-section-filter" className="sr-only">
                  {t.sectionsHeading}
                </label>
                <select
                  id="library-section-filter"
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs rounded-lg border border-stone-300 dark:border-emerald-800 bg-stone-50 dark:bg-[#0A1410] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
                >
                  <option value="all">
                    {t.filterAll} — {t.sectionsHeading}
                  </option>
                  {sections.map((sec) => (
                    <option key={sec.slug} value={sec.slug}>
                      {String(sec.id).padStart(2, '0')}. {pickLocalized(sec.title, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {allowedTypes.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#0A1410] border border-stone-200 dark:border-emerald-950 self-start">
                <button
                  type="button"
                  onClick={() => setSubFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subFilter === 'all'
                      ? 'bg-white dark:bg-emerald-900 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {t.filterAll}
                </button>
                {allowedTypes.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setSubFilter(tp)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      subFilter === tp
                        ? 'bg-white dark:bg-emerald-900 text-stone-900 dark:text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {tp === 'quran'
                      ? t.evidenceQuran
                      : tp === 'tafsir'
                      ? t.evidenceTafsir
                      : tp === 'paul'
                      ? t.evidencePaul
                      : t.evidenceHistory}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4">
          <ArchivalImage
            src="/src/assets/images/illuminated_codex_folio_1796624028670.jpg"
            alt={
              lang === 'ar'
                ? 'مخطوطة تراثية مزخرفة بالزخارف الهندسية الزمردية والذهبية'
                : 'Illuminated manuscript folio with emerald and gold Islamic geometric framing'
            }
            className="h-full min-h-[190px]"
          />
        </div>
      </div>

      {/* Results Count */}
      <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
        {filtered.length} {lang === 'ar' ? 'مرجع موثق' : 'verified entries'}
      </p>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] text-center space-y-3">
          <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">{t.noResultsTitle}</h3>
          <p className="text-sm text-stone-600 dark:text-stone-400">{t.noResultsDesc}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#064E3B] text-white hover:bg-[#053F30] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إعادة ضبط المرشحات' : 'Reset Filters'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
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
      )}
    </div>
  );
}
