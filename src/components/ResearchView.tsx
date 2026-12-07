import { useEffect, useState, type FormEvent } from 'react';
import { Download, FileText } from 'lucide-react';
import type { SupportedLanguage } from '../types/knowledge.ts';
import type { ResearchReport } from '../lib/agents/researchEngine.ts';
import type { UiDictionary } from '../lib/i18n/translations.ts';

interface ResearchViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  initialTopic?: string;
  onClearInitialTopic?: () => void;
}

const PRESET_TOPICS: Record<'ar' | 'en', string[]> = {
  ar: [
    'التوحيد في دعوة عيسى عليه السلام ومجمع نيقية',
    'كلام عيسى في المهد ومعجزاته بإذن الله',
    'بولس الطرسوسي وأثره في المذاهب المسيحية المبكرة',
    'أحاديث نزول عيسى عليه السلام في آخر الزمان',
  ],
  en: [
    'Monotheism in Isa’s Call vs. the Council of Nicaea',
    'Speech in the Cradle and Miracles by Allah’s Permission',
    'Paul of Tarsus and Early Christian Sects',
    'Authenticated Hadiths on Isa’s End-Times Descent',
  ],
};

export function ResearchView({ lang, t, initialTopic, onClearInitialTopic }: ResearchViewProps) {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ResearchReport | null>(null);

  const generateReport = async (selectedTopic: string) => {
    const trimmed = selectedTopic.trim();
    if (trimmed.length < 2 || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/research/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: trimmed, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Failed to generate report.');
        return;
      }
      setReport(data as ResearchReport);
    } catch {
      setError(lang === 'ar' ? 'تعذر إنشاء التقرير البحثي.' : 'Unable to generate research report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTopic && initialTopic.trim().length >= 2) {
      setTopic(initialTopic);
      void generateReport(initialTopic);
      onClearInitialTopic?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopic]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void generateReport(topic);
  };

  const handleDownload = () => {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isa-knowledge-report-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const presets = lang === 'ar' || lang === 'ur' ? PRESET_TOPICS.ar : PRESET_TOPICS.en;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15]">
        <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-50">
          {t.researchTitle}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-3xl">
          {t.researchSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
          <label htmlFor="research-topic-input" className="sr-only">
            {t.researchTopicPlaceholder}
          </label>
          <input
            id="research-topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t.researchTopicPlaceholder}
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-stone-300 dark:border-emerald-800 bg-stone-50 dark:bg-[#0A1410] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          <button
            type="submit"
            disabled={loading || topic.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] hover:bg-[#053F30] disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>{t.researchGenerateBtn}</span>
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setTopic(preset);
                void generateReport(preset);
              }}
              className="text-xs px-3 py-1.5 rounded-md border border-stone-200 dark:border-emerald-900/60 bg-stone-50 dark:bg-[#0B1511] text-stone-700 dark:text-stone-300 hover:border-emerald-700 cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 text-sm text-red-700 dark:text-red-300">{error}</p>
        )}
      </div>

      {report && (
        <section className="rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-4 bg-[#F7F6F0] dark:bg-[#0B1511]">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-stone-600 dark:text-stone-300">
              <span>{t.evidenceQuran}: {report.sections.quranCount}</span>
              <span aria-hidden="true">·</span>
              <span>{t.evidenceTafsir}: {report.sections.tafsirCount}</span>
              <span aria-hidden="true">·</span>
              <span>{t.evidenceHadith}: {report.sections.hadithCount}</span>
              <span aria-hidden="true">·</span>
              <span>{t.evidenceHistory}: {report.sections.historicalCount}</span>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#064E3B] text-white hover:bg-[#053F30] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.researchExportBtn}</span>
            </button>
          </div>

          <pre className="p-6 text-sm text-stone-800 dark:text-stone-200 whitespace-pre-wrap leading-relaxed font-sans overflow-x-auto">
            {report.markdown}
          </pre>
        </section>
      )}
    </div>
  );
}
