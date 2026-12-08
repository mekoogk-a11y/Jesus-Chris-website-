import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookCheck,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  GraduationCap,
  Search,
} from 'lucide-react';
import type { PublicUser, SupportedLanguage } from '../types/knowledge.ts';
import type {
  LibraryCategoryId,
  LibraryCategoryMeta,
  ResearchPaper,
} from '../types/library.ts';
import type { ResearchReport } from '../lib/agents/researchEngine.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { LIBRARY_CATEGORIES } from '../lib/library/booksData.ts';
import {
  getCategoryShortCode,
  getEpistemologyTierLabel,
  getReviewStatusLabel,
  isArabicLocale,
} from '../lib/library/labels.ts';
import { applySeoMetadata, buildPaperJsonLd } from '../lib/seo/metadata.ts';

interface ResearchViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  initialTopic?: string;
  onClearInitialTopic?: () => void;
  papers?: ResearchPaper[];
  categories?: LibraryCategoryMeta[];
  user?: PublicUser | null;
  token?: string | null;
  onRefreshLibrary?: () => Promise<void>;
  onGoToSettings?: () => void;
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

type ResearchSubTab = 'published' | 'submit' | 'builder';

export function ResearchView({
  lang,
  t,
  initialTopic,
  onClearInitialTopic,
  papers = [],
  categories = LIBRARY_CATEGORIES,
  user = null,
  token = null,
  onRefreshLibrary,
  onGoToSettings,
}: ResearchViewProps) {
  const isAr = isArabicLocale(lang);
  const [subTab, setSubTab] = useState<ResearchSubTab>(initialTopic ? 'builder' : 'published');

  // Published papers catalog + reader state
  const [catFilter, setCatFilter] = useState<LibraryCategoryId | 'ALL'>('ALL');
  const [paperSearch, setPaperSearch] = useState('');
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [allPapersList, setAllPapersList] = useState<ResearchPaper[]>(papers);

  // Researcher submission form state
  const [subTitleAr, setSubTitleAr] = useState('');
  const [subTitleEn, setSubTitleEn] = useState('');
  const [subResearcherName, setSubResearcherName] = useState(user?.name || '');
  const [subAffiliation, setSubAffiliation] = useState('');
  const [subCategory, setSubCategory] = useState<LibraryCategoryId>('F');
  const [subAbstractAr, setSubAbstractAr] = useState('');
  const [subBodyAr, setSubBodyAr] = useState('');
  const [subKeywords, setSubKeywords] = useState('');
  const [subReferences, setSubReferences] = useState('');
  const [submittingPaper, setSubmittingPaper] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  // Research report builder state
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ResearchReport | null>(null);

  const canSubmitPaper = Boolean(
    user && (user.role === 'admin' || user.role === 'editor' || user.role === 'researcher')
  );

  useEffect(() => {
    if (papers.length > 0) {
      setAllPapersList(papers);
    }
  }, [papers]);

  // If authenticated researcher/editor/admin, also fetch includeAll=1 so drafts/under_review papers show clearly
  useEffect(() => {
    if (canSubmitPaper && token) {
      fetch('/api/research/papers?includeAll=1')
        .then((r) => r.json())
        .then((d: { papers?: ResearchPaper[] }) => {
          if (Array.isArray(d.papers)) setAllPapersList(d.papers);
        })
        .catch(() => {});
    }
  }, [canSubmitPaper, token]);

  useEffect(() => {
    if (user?.name && !subResearcherName) {
      setSubResearcherName(user.name);
    }
  }, [user?.name, subResearcherName]);

  const filteredPapers = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    return allPapersList.filter((p) => {
      if (!canSubmitPaper && p.reviewStatus !== 'approved') return false;
      if (catFilter !== 'ALL' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      const hay = `${p.title.ar} ${p.title.en} ${p.researcherName} ${p.abstract.ar} ${p.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allPapersList, canSubmitPaper, catFilter, paperSearch]);

  const selectedPaper = useMemo(
    () => filteredPapers.find((p) => p.id === selectedPaperId) || null,
    [filteredPapers, selectedPaperId]
  );

  useEffect(() => {
    if (!selectedPaper) return;
    applySeoMetadata({
      title: `${pickLocalized(selectedPaper.title, lang)} | ${
        isAr ? 'مركز البحوث — موقع المسيح عليه السلام' : 'Research Center — Al-Masih (AS)'
      }`,
      description: pickLocalized(selectedPaper.abstract, lang).slice(0, 160),
      lang,
      jsonLd: buildPaperJsonLd(selectedPaper, lang),
    });
  }, [selectedPaper, lang, isAr]);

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
      setError(isAr ? 'تعذر إنشاء التقرير البحثي.' : 'Unable to generate research report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTopic && initialTopic.trim().length >= 2) {
      setSubTab('builder');
      setTopic(initialTopic);
      void generateReport(initialTopic);
      onClearInitialTopic?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopic]);

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    void generateReport(topic);
  };

  const handleDownloadReport = () => {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `almasih-research-report-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmitResearchPaper = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !canSubmitPaper || submittingPaper) return;
    setSubmittingPaper(true);
    setSubmitNotice(null);
    try {
      const res = await fetch('/api/research/papers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          titleAr: subTitleAr,
          titleEn: subTitleEn || subTitleAr,
          researcherName: subResearcherName,
          researcherAffiliation: subAffiliation,
          categoryId: subCategory,
          abstractAr: subAbstractAr,
          bodyAr: subBodyAr || subAbstractAr,
          keywords: subKeywords,
          references: subReferences,
        }),
      });
      const data = (await res.json()) as { paper?: ResearchPaper; error?: string };
      if (!res.ok || !data.paper) {
        setSubmitNotice(data.error || (isAr ? 'تعذر إرسال البحث.' : 'Submission failed.'));
        return;
      }
      setAllPapersList((prev) => [data.paper!, ...prev]);
      setSubTitleAr('');
      setSubTitleEn('');
      setSubAbstractAr('');
      setSubBodyAr('');
      setSubKeywords('');
      setSubReferences('');
      setSubmitNotice(
        isAr
          ? 'تم إرسال الورقة البحثية بنجاح وتصنيفها مبدئياً ضمن «الأبحاث غير المحكمة» بانتظار اعتماد المحرر العلمي.'
          : 'Paper submitted to the peer-review queue under "Unrefereed Research" pending editorial approval.'
      );
      if (onRefreshLibrary) {
        await onRefreshLibrary();
      }
    } catch {
      setSubmitNotice(isAr ? 'حدث خطأ أثناء الإرسال.' : 'Network error during submission.');
    } finally {
      setSubmittingPaper(false);
    }
  };

  const presets = isAr ? PRESET_TOPICS.ar : PRESET_TOPICS.en;

  return (
    <div className="space-y-6" data-testid="research-center-view">
      {/* Research Center Hero & Sub-Navigation */}
      <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide text-[#B68D40] dark:text-[#E5C76B]">
              {isAr
                ? 'مركز الدراسات الأكاديمية المحكمة · فصل الأبحاث المحكمة عن قيد التحكيم'
                : 'Academic Research Center · Refereed vs. Unrefereed Separation'}
            </p>
            <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {t.researchTitle}
            </h1>
            <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] max-w-3xl">
              {t.researchSubtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={isAr ? 'أقسام مركز البحوث' : 'Research Center Tabs'}
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F1EFE9] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/60"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'published'}
              data-testid="research-tab-published"
              onClick={() => setSubTab('published')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                subTab === 'published'
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#064E3B]'
              }`}
            >
              <BookCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'الأبحاث المنشورة' : 'Published Papers'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'submit'}
              data-testid="research-tab-submit"
              onClick={() => setSubTab('submit')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                subTab === 'submit'
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#064E3B]'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'تقديم بحث للتحكيم' : 'Submit Research'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'builder'}
              data-testid="research-tab-builder"
              onClick={() => setSubTab('builder')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                subTab === 'builder'
                  ? 'bg-[#B68D40] text-white shadow-sm'
                  : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#B68D40]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isAr ? 'منشئ التقارير الآلي' : 'Report Builder'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* TAB 1: Peer-Reviewed Research Papers Library */}
      {subTab === 'published' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[#57534E] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={paperSearch}
                onChange={(e) => setPaperSearch(e.target.value)}
                placeholder={
                  isAr
                    ? 'ابحث في عنوان البحث، اسم الباحث، أو الكلمات المفتاحية...'
                    : 'Search paper titles, researchers, or keywords...'
                }
                className="w-full ps-9 pe-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA]"
              />
            </div>

            <select
              aria-label={isAr ? 'تصفية حسب القسم' : 'Filter by category'}
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as LibraryCategoryId | 'ALL')}
              className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA]"
            >
              <option value="ALL">{isAr ? 'جميع التصنيفات (A–G)' : 'All Categories (A–G)'}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryShortCode(c.id, lang)}
                </option>
              ))}
            </select>
          </div>

          {selectedPaper ? (
            <article className="p-6 sm:p-8 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E4DC] dark:border-emerald-900/60 pb-4">
                <button
                  type="button"
                  onClick={() => setSelectedPaperId(null)}
                  className="text-xs font-semibold text-[#064E3B] dark:text-[#E5C76B] hover:underline cursor-pointer"
                >
                  {isAr ? '← العودة لقائمة الأبحاث' : '← Back to Papers List'}
                </button>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={getEpistemologyTierLabel(selectedPaper.epistemologyTier, lang).badgeTone}>
                    {getEpistemologyTierLabel(selectedPaper.epistemologyTier, lang).label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={getReviewStatusLabel(selectedPaper.reviewStatus, lang).toneClass}>
                    {getReviewStatusLabel(selectedPaper.reviewStatus, lang).label}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display-editorial text-2xl sm:text-3xl font-bold text-[#064E3B] dark:text-white">
                  {pickLocalized(selectedPaper.title, lang)}
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D6D3CD]">
                  <span className="font-semibold text-[#064E3B] dark:text-[#E5C76B]">
                    {selectedPaper.researcherName}
                  </span>
                  {selectedPaper.researcherAffiliation ? ` — ${selectedPaper.researcherAffiliation}` : ''} ·{' '}
                  {selectedPaper.publishedDate} · {getCategoryShortCode(selectedPaper.categoryId, lang)}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/60 space-y-1.5">
                <h3 className="text-xs font-bold text-[#B68D40] dark:text-[#E5C76B]">
                  {isAr ? 'ملخص البحث (Abstract)' : 'Abstract'}
                </h3>
                <p className="text-sm text-[#1C1917] dark:text-[#F5F2EA] leading-relaxed">
                  {pickLocalized(selectedPaper.abstract, lang)}
                </p>
              </div>

              <div className="text-sm sm:text-base text-[#1C1917] dark:text-[#F5F2EA] leading-loose whitespace-pre-line">
                {pickLocalized(selectedPaper.body, lang)}
              </div>

              {selectedPaper.references.length > 0 && (
                <div className="pt-4 border-t border-[#E7E4DC] dark:border-emerald-900/60 space-y-2">
                  <h3 className="text-xs font-bold text-[#064E3B] dark:text-[#E5C76B]">
                    {isAr ? 'قائمة المصادر والمراجع العلمية' : 'Academic References'}
                  </h3>
                  <ul className="list-disc list-inside text-xs text-[#57534E] dark:text-[#D6D3CD] space-y-1">
                    {selectedPaper.references.map((ref, i) => (
                      <li key={i}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPapers.map((paper) => {
                const tier = getEpistemologyTierLabel(paper.epistemologyTier, lang);
                const status = getReviewStatusLabel(paper.reviewStatus, lang);
                return (
                  <article
                    key={paper.id}
                    className="p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className={tier.badgeTone}>{tier.label}</span>
                        <span className={status.toneClass}>{status.label}</span>
                      </div>
                      <h2 className="font-display-editorial text-lg font-bold text-[#064E3B] dark:text-white leading-snug">
                        {pickLocalized(paper.title, lang)}
                      </h2>
                      <p className="text-xs text-[#8C6A2A] dark:text-[#E5C76B]">
                        {paper.researcherName}
                        {paper.researcherAffiliation ? ` · ${paper.researcherAffiliation}` : ''} ·{' '}
                        <span className="font-mono-tabular">{paper.publishedDate}</span>
                      </p>
                      <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D6D3CD] line-clamp-3 leading-relaxed">
                        {pickLocalized(paper.abstract, lang)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E7E4DC] dark:border-emerald-900/60">
                      <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                        {getCategoryShortCode(paper.categoryId, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedPaperId(paper.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
                      >
                        {isAr ? 'قراءة البحث كاملاً' : 'Read Full Paper'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Submit Academic Research Paper (Researcher / Editor / Admin) */}
      {subTab === 'submit' && (
        <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-display-editorial text-xl font-bold text-[#064E3B] dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#B68D40]" />
              <span>
                {isAr
                  ? 'نموذج تقديم ورقة بحثية للتحكيم العلمي'
                  : 'Submit Academic Paper for Peer Review'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D6D3CD]">
              {isAr
                ? 'كل بحث مرسل يدخل في «الأبحاث غير المحكمة / قيد التحكيم» ويُعرض على لجنة التحرير قبل ترقيته إلى الدراسات الحديثة المحكمة.'
                : 'Every submitted paper enters "Unrefereed Research" until reviewed and approved by the Editorial Board.'}
            </p>
          </div>

          {!canSubmitPaper ? (
            <div className="p-5 rounded-xl border border-[#B68D40]/45 bg-[#FAF6EA] dark:bg-[#091812] space-y-3">
              <p className="text-sm text-[#064E3B] dark:text-[#E5C76B]">
                {isAr
                  ? 'تقديم الأوراق البحثية متاح لأصحاب صلاحية «باحث معتمد» أو «محرر علمي» أو «مدير». يرجى تسجيل الدخول أو طلب الترقية من الإدارة.'
                  : 'Submitting papers requires Researcher, Editor, or Administrator permissions. Please sign in to continue.'}
              </p>
              {onGoToSettings && (
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
                >
                  {t.signInTitle}
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmitResearchPaper} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="paper-title-ar" className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان البحث (عربي)' : 'Paper Title (Arabic)'}
                </label>
                <input
                  id="paper-title-ar"
                  type="text"
                  required
                  value={subTitleAr}
                  onChange={(e) => setSubTitleAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="paper-title-en" className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان البحث (إنجليزي - اختياري)' : 'Paper Title (English)'}
                </label>
                <input
                  id="paper-title-en"
                  type="text"
                  value={subTitleEn}
                  onChange={(e) => setSubTitleEn(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="paper-researcher" className="block text-xs font-medium mb-1">
                  {isAr ? 'اسم الباحث' : 'Researcher Name'}
                </label>
                <input
                  id="paper-researcher"
                  type="text"
                  required
                  value={subResearcherName}
                  onChange={(e) => setSubResearcherName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="paper-category" className="block text-xs font-medium mb-1">
                  {isAr ? 'القسم العلمي' : 'Academic Category'}
                </label>
                <select
                  id="paper-category"
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value as LibraryCategoryId)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryShortCode(c.id, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="paper-affiliation" className="block text-xs font-medium mb-1">
                  {isAr ? 'الجهة الأكاديمية / التخصص (اختياري)' : 'Institution / Affiliation'}
                </label>
                <input
                  id="paper-affiliation"
                  type="text"
                  value={subAffiliation}
                  onChange={(e) => setSubAffiliation(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="paper-abstract" className="block text-xs font-medium mb-1">
                  {isAr ? 'المستخلص العلمي (Abstract)' : 'Abstract'}
                </label>
                <textarea
                  id="paper-abstract"
                  rows={3}
                  required
                  value={subAbstractAr}
                  onChange={(e) => setSubAbstractAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="paper-body" className="block text-xs font-medium mb-1">
                  {isAr ? 'متن البحث وتفصيل المسألة' : 'Full Paper Body'}
                </label>
                <textarea
                  id="paper-body"
                  rows={6}
                  value={subBodyAr}
                  onChange={(e) => setSubBodyAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="paper-keywords" className="block text-xs font-medium mb-1">
                  {isAr ? 'الكلمات المفتاحية (مفصولة بفاصلة)' : 'Keywords (comma separated)'}
                </label>
                <input
                  id="paper-keywords"
                  type="text"
                  value={subKeywords}
                  onChange={(e) => setSubKeywords(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="paper-refs" className="block text-xs font-medium mb-1">
                  {isAr ? 'المراجع (مرجع في كل سطر)' : 'References (one per line)'}
                </label>
                <input
                  id="paper-refs"
                  type="text"
                  value={subReferences}
                  onChange={(e) => setSubReferences(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={submittingPaper}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white disabled:opacity-50 cursor-pointer"
                >
                  {submittingPaper
                    ? isAr
                      ? 'جاري الإرسال...'
                      : 'Submitting...'
                    : isAr
                    ? 'إرسال للجنة التحكيم العلمي'
                    : 'Submit for Peer Review'}
                </button>
                {submitNotice && (
                  <p className="text-xs font-medium text-[#064E3B] dark:text-[#6EE7B7] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{submitNotice}</span>
                  </p>
                )}
              </div>
            </form>
          )}
        </section>
      )}

      {/* TAB 3: Automated Academic Report Builder (Preserved Feature) */}
      {subTab === 'builder' && (
        <div className="space-y-6">
          <div className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
            <h2 className="font-display-editorial text-xl font-bold text-[#064E3B] dark:text-white">
              {isAr ? 'منشئ التقارير البحثية الموثقة (Markdown)' : 'Automated Markdown Research Dossier'}
            </h2>
            <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#D6D3CD] max-w-3xl">
              {isAr
                ? 'ينسّق تقارير شاملة تجمع الأدلة من القرآن، التفسير، الحديث، وكتب التراث الإسلامي.'
                : 'Synthesizes structured research dossiers grounded in Quran, Tafsir, Hadith, and Heritage Books.'}
            </p>

            <form onSubmit={handleReportSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
              <label htmlFor="research-topic-input" className="sr-only">
                {t.researchTopicPlaceholder}
              </label>
              <input
                id="research-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={t.researchTopicPlaceholder}
                className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA] focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
              />
              <button
                type="submit"
                disabled={loading || topic.trim().length < 2}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] hover:bg-[#047857] disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="text-xs px-3 py-1.5 rounded-md border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#07130F] text-[#57534E] dark:text-[#D6D3CD] hover:border-[#B68D40] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            {error && <p className="mt-4 text-sm text-red-700 dark:text-red-300">{error}</p>}
          </div>

          {report && (
            <section className="rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E7E4DC] dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-4 bg-[#FAF8F3] dark:bg-[#07130F]">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                  <span>
                    {t.evidenceQuran}: {report.sections.quranCount}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.evidenceTafsir}: {report.sections.tafsirCount}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.evidenceHadith}: {report.sections.hadithCount}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.evidenceHistory}: {report.sections.historicalCount}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#064E3B] text-white hover:bg-[#047857] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.researchExportBtn}</span>
                </button>
              </div>

              <pre className="p-6 text-sm text-[#1C1917] dark:text-[#F5F2EA] whitespace-pre-wrap leading-relaxed font-sans overflow-x-auto">
                {report.markdown}
              </pre>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
