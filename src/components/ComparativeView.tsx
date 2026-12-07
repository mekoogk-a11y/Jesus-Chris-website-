import type { ComparativeTopic, SupportedLanguage } from '../types/knowledge.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';

interface ComparativeViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  topics: ComparativeTopic[];
}

export function ComparativeView({ lang, t, topics }: ComparativeViewProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-stone-200 dark:border-emerald-900/60 pb-5">
        <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-50">
          {t.tabComparative}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-3xl">
          {lang === 'ar'
            ? 'مقارنة علمية موضوعية بين النصوص الإسلامية المحكمة (القرآن والسنة الصحيحة) وبين التطور اللاهوتي الكنسي وتقريرات الدراسات التاريخية النقدية.'
            : 'Academic side-by-side comparison between Islamic scriptural foundations, historical Christian conciliar developments, and critical scholarship.'}
        </p>
      </div>

      <div className="space-y-6">
        {topics.map((topic, idx) => (
          <section
            key={topic.id}
            className="rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-stone-200 dark:border-emerald-900/60 bg-[#F7F6F0] dark:bg-[#0B1511] flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                <span className="font-mono-tabular text-sm text-[#8A6320] dark:text-[#D4AF37] me-2">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                {pickLocalized(topic.topic, lang)}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-stone-200 dark:divide-emerald-900/60">
              <div className="p-5 space-y-2">
                <h3 className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  {lang === 'ar' ? 'العقيدة الإسلامية الموثقة' : 'Islamic Scriptural Position'}
                </h3>
                <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                  {pickLocalized(topic.islamicPosition, lang)}
                </p>
                <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400 pt-2">
                  {topic.islamicSources}
                </p>
              </div>

              <div className="p-5 space-y-2">
                <h3 className="text-xs font-semibold text-[#8A6320] dark:text-[#D4AF37]">
                  {lang === 'ar' ? 'التطور التاريخي الكنسي' : 'Christian Historical & Conciliar Shift'}
                </h3>
                <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                  {pickLocalized(topic.christianDevelopment, lang)}
                </p>
                <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400 pt-2">
                  {topic.christianSources}
                </p>
              </div>

              <div className="p-5 space-y-2">
                <h3 className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                  {lang === 'ar' ? 'التحليل الأكاديمي المقارن' : 'Academic Historiographical Synthesis'}
                </h3>
                <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {pickLocalized(topic.academicAnalysis, lang)}
                </p>
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
