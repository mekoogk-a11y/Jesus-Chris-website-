import { Bookmark, ExternalLink } from 'lucide-react';
import type { KnowledgeEntry, SupportedLanguage } from '../types/knowledge.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';

interface EvidenceCardProps {
  entry: KnowledgeEntry;
  lang: SupportedLanguage;
  t: UiDictionary;
  isBookmarked?: boolean;
  onToggleBookmark?: (entryId: string) => void;
}

export function EvidenceCard({
  entry,
  lang,
  t,
  isBookmarked = false,
  onToggleBookmark,
}: EvidenceCardProps) {
  const typeLabelMap: Record<KnowledgeEntry['evidenceType'], string> = {
    quran: t.evidenceQuran,
    tafsir: t.evidenceTafsir,
    hadith: t.evidenceHadith,
    history: t.evidenceHistory,
    paul: t.evidencePaul,
    comparative: t.evidenceComparative,
  };

  const gradeLabels: Record<KnowledgeEntry['verificationGrade'], string> = {
    quran_qati: lang === 'ar' ? 'قطعي الثبوت (قرآن كريم)' : 'Definitive Revelation (Quran)',
    sahih: lang === 'ar' ? 'حديث صحيح' : 'Authentic (Sahih)',
    hasan: lang === 'ar' ? 'حديث حسن' : 'Sound (Hasan)',
    tafsir_muatamad: lang === 'ar' ? 'تفسير معتبر' : 'Classical Exegesis',
    historical_primary: lang === 'ar' ? 'مصدر تاريخي أولي' : 'Primary Historical Source',
    academic_consensus: lang === 'ar' ? 'توثيق أكاديمي مقارن' : 'Academic Consensus',
  };

  const verifiedTranslation =
    entry.translations?.[lang] || (lang !== 'ar' ? entry.translations?.en : undefined);

  return (
    <article className="rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] p-6 transition-colors">
      {/* Unboxed Zero-Pill Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#0F294A] dark:text-[#9EC2F0] font-semibold">
          <span>{typeLabelMap[entry.evidenceType]}</span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="text-slate-600 dark:text-slate-400 font-normal">
            {gradeLabels[entry.verificationGrade]}
          </span>
          {entry.surahName && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-mono-tabular text-[#B8860B] dark:text-[#E7C86B]">
                {entry.surahName} ({entry.ayahNumber})
              </span>
            </>
          )}
          {entry.hadithCollection && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="font-mono-tabular text-[#B8860B] dark:text-[#E7C86B]">
                {entry.hadithCollection} #{entry.hadithNumber}
              </span>
            </>
          )}
          {entry.tafsirBook && (
            <>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-[#B8860B] dark:text-[#E7C86B]">{entry.tafsirBook}</span>
            </>
          )}
        </div>

        {onToggleBookmark && (
          <button
            type="button"
            onClick={() => onToggleBookmark(entry.id)}
            aria-label={`${isBookmarked ? t.savedBookmark : t.saveBookmark}: ${pickLocalized(entry.title, lang)}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isBookmarked
                ? 'bg-[#0F294A] text-white border-[#0F294A]'
                : 'bg-transparent text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#2A426B] hover:border-[#C9A227]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isBookmarked ? t.savedBookmark : t.saveBookmark}</span>
          </button>
        )}
      </div>

      <h3 className="text-lg font-semibold text-[#0F294A] dark:text-[#F1F4FA] leading-snug mb-3">
        {pickLocalized(entry.title, lang)}
      </h3>

      {entry.arabicOriginal && (
        <div
          dir="rtl"
          lang="ar"
          className="my-4 p-4 rounded-lg bg-[#FAF8F3] dark:bg-[#0C1729] border border-slate-200/80 dark:border-[#1E3254]"
        >
          <p className="text-[11px] font-medium text-[#B8860B] dark:text-[#E7C86B] mb-1.5">
            {t.arabicOriginalLabel}
          </p>
          <p className="font-quran text-xl md:text-2xl text-[#0F1B2E] dark:text-[#F5F3EC] leading-loose">
            {entry.arabicOriginal}
          </p>
        </div>
      )}

      {verifiedTranslation && (
        <div className="my-3 p-4 rounded-lg bg-[#F2F3F7] dark:bg-[#14233B] border border-slate-200/70 dark:border-[#243B61]">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            {t.verifiedTranslationLabel} — {verifiedTranslation.translator}
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed italic">
            “{verifiedTranslation.text}”
          </p>
        </div>
      )}

      {entry.historicalOriginalText && (
        <div
          dir="ltr"
          className="my-3 p-3.5 rounded-lg bg-[#F2F3F7] dark:bg-[#14233B] border border-slate-200/70 dark:border-[#243B61] text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
        >
          {entry.historicalOriginalText}
        </div>
      )}

      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mt-3 max-w-[75ch]">
        {pickLocalized(entry.summary, lang)}
      </p>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1E3254] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          {entry.mufassir && <span>{entry.mufassir}</span>}
          {entry.volume && (
            <>
              <span aria-hidden="true">·</span>
              <span>{entry.volume}</span>
            </>
          )}
          {entry.page && (
            <>
              <span aria-hidden="true">·</span>
              <span>{entry.page}</span>
            </>
          )}
          {entry.narrator && <span>{entry.narrator}</span>}
          {entry.hadithGrade && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F294A] dark:text-[#9EC2F0] font-medium">
                {entry.hadithGrade}
              </span>
            </>
          )}
          {entry.historicalAuthor && <span>{entry.historicalAuthor}</span>}
          {entry.historicalWork && (
            <>
              <span aria-hidden="true">·</span>
              <span>{entry.historicalWork}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono-tabular">{entry.updatedAt}</span>
          <a
            href={entry.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#0F294A] dark:text-[#E7C86B] hover:underline font-medium"
          >
            <span>{t.sourceLabel}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
