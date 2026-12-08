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
    <article className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] p-6 transition-colors">
      {/* Unboxed Zero-Pill Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#064E3B] dark:text-[#6EE7B7] font-semibold">
          <span>{typeLabelMap[entry.evidenceType]}</span>
          <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
          <span className="text-[#57534E] dark:text-[#D6D3CD] font-normal">
            {gradeLabels[entry.verificationGrade]}
          </span>
          {entry.surahName && (
            <>
              <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
              <span className="font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
                {entry.surahName} ({entry.ayahNumber})
              </span>
            </>
          )}
          {entry.hadithCollection && (
            <>
              <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
              <span className="font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
                {entry.hadithCollection} #{entry.hadithNumber}
              </span>
            </>
          )}
          {entry.tafsirBook && (
            <>
              <span aria-hidden="true" className="text-[#D6D3CD]">·</span>
              <span className="text-[#B68D40] dark:text-[#E5C76B]">{entry.tafsirBook}</span>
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
                ? 'bg-[#064E3B] text-white border-[#064E3B]'
                : 'bg-transparent text-[#1C1917] dark:text-[#F5F2EA] border-[#E7E4DC] dark:border-emerald-800 hover:border-[#B68D40]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isBookmarked ? t.savedBookmark : t.saveBookmark}</span>
          </button>
        )}
      </div>

      <h3 className="text-lg font-semibold text-[#064E3B] dark:text-[#F5F2EA] leading-snug mb-3">
        {pickLocalized(entry.title, lang)}
      </h3>

      {entry.arabicOriginal && (
        <div
          dir="rtl"
          lang="ar"
          className="my-4 p-4 rounded-lg bg-[#FAF8F3] dark:bg-[#0A1813] border border-[#E7E4DC] dark:border-emerald-900/50"
        >
          <p className="text-[11px] font-medium text-[#B68D40] dark:text-[#E5C76B] mb-1.5">
            {t.arabicOriginalLabel}
          </p>
          <p className="font-quran text-xl md:text-2xl text-[#1C1917] dark:text-[#F5F2EA] leading-loose">
            {entry.arabicOriginal}
          </p>
        </div>
      )}

      {verifiedTranslation && (
        <div className="my-3 p-4 rounded-lg bg-[#F1EFE9] dark:bg-[#081510] border border-[#E7E4DC] dark:border-emerald-900/50">
          <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E] mb-1">
            {t.verifiedTranslationLabel} — {verifiedTranslation.translator}
          </p>
          <p className="text-sm text-[#1C1917] dark:text-[#F5F2EA] leading-relaxed italic">
            “{verifiedTranslation.text}”
          </p>
        </div>
      )}

      {entry.historicalOriginalText && (
        <div
          dir="ltr"
          className="my-3 p-3.5 rounded-lg bg-[#F1EFE9] dark:bg-[#081510] border border-[#E7E4DC] dark:border-emerald-900/50 text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed"
        >
          {entry.historicalOriginalText}
        </div>
      )}

      <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] leading-relaxed mt-3 max-w-[75ch]">
        {pickLocalized(entry.summary, lang)}
      </p>

      <div className="mt-4 pt-3 border-t border-[#E7E4DC]/70 dark:border-emerald-900/40 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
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
              <span className="text-[#064E3B] dark:text-[#6EE7B7] font-medium">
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
            className="inline-flex items-center gap-1 text-[#064E3B] dark:text-[#E5C76B] hover:underline font-medium"
          >
            <span>{t.sourceLabel}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
