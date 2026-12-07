import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  RefreshCw,
  Settings,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  EncyclopediaSection,
  EvidenceType,
  IntegrationStatus,
  KnowledgeEntry,
  PublicUser,
  SupportedLanguage,
  UserRole,
} from '../types/knowledge.ts';
import type {
  AppConfigState,
  DonationRecord,
  FeedbackRecord,
  TelemetrySnapshot,
  UserContributionItem,
} from '../types/eissa.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { auth } from '../lib/firebase.ts';
import {
  adminAcknowledgeDonation,
  adminMarkFeedbackReviewed,
  adminUpdateContributionClassification,
  loadAdminFirestoreOverview,
  saveFirestoreAppConfig,
} from '../services/FirebaseService.ts';
import { GoogleAuthButton } from './GoogleAuthButton.tsx';

interface AdminViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  user: PublicUser | null;
  token: string | null;
  sections: EncyclopediaSection[];
  entries: KnowledgeEntry[];
  appConfig: AppConfigState;
  allowedModels: string[];
  onAppConfigUpdated: (cfg: AppConfigState) => void;
  onRefreshKnowledge: () => Promise<void>;
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onGoToSettings: () => void;
}

export function AdminView({
  lang,
  t,
  user,
  token,
  sections,
  entries,
  appConfig,
  allowedModels,
  onAppConfigUpdated,
  onRefreshKnowledge,
  onAuthSuccess,
  onGoToSettings,
}: AdminViewProps) {
  const isAr = lang === 'ar' || lang === 'ur';
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [fsUsersCount, setFsUsersCount] = useState<number | null>(null);
  const [fsConvCount, setFsConvCount] = useState<number | null>(null);
  const [contributions, setContributions] = useState<UserContributionItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [verifyingLive, setVerifyingLive] = useState(false);

  // Runtime non-secret AppSettings & Ticker form (NO API KEY inputs ever)
  const [tickerTextAr, setTickerTextAr] = useState(appConfig.tickerTextAr);
  const [tickerTextEn, setTickerTextEn] = useState(appConfig.tickerTextEn);
  const [tickerEnabled, setTickerEnabled] = useState(appConfig.tickerEnabled);
  const [geminiModel, setGeminiModel] = useState(appConfig.geminiModel);
  const [thinkingLevel, setThinkingLevel] = useState<'LOW' | 'MEDIUM' | 'HIGH'>(
    appConfig.thinkingLevel
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // Add / Edit Source Form State
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [sectionSlug, setSectionSlug] = useState(sections[0]?.slug || 'annunciation-and-birth');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('history');
  const [summaryAr, setSummaryAr] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [sourceUrl, setSourceUrl] = useState('https://quran.com');
  const [arabicOriginal, setArabicOriginal] = useState('');

  const isPrivileged = user && (user.role === 'admin' || user.role === 'researcher');
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setTickerTextAr(appConfig.tickerTextAr);
    setTickerTextEn(appConfig.tickerTextEn);
    setTickerEnabled(appConfig.tickerEnabled);
    setGeminiModel(appConfig.geminiModel);
    setThinkingLevel(appConfig.thinkingLevel);
  }, [appConfig]);

  useEffect(() => {
    if (!token || !isPrivileged) {
      fetch('/api/health')
        .then((r) => r.json())
        .then((d: { integrations?: IntegrationStatus[] }) => {
          if (d.integrations) setIntegrations(d.integrations);
        })
        .catch(() => {});
      return;
    }

    fetch('/api/admin/integrations', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d: { integrations?: IntegrationStatus[] }) => {
        if (d.integrations) setIntegrations(d.integrations);
      })
      .catch(() => {});

    if (isAdmin) {
      fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((d: { users?: PublicUser[] }) => {
          if (d.users) setUsers(d.users);
        })
        .catch(() => {});

      fetch('/api/admin/telemetry', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((d: { telemetry?: TelemetrySnapshot; feedbacks?: FeedbackRecord[]; donations?: DonationRecord[] }) => {
          if (d.telemetry) setTelemetry(d.telemetry);
          if (Array.isArray(d.feedbacks) && feedbacks.length === 0) setFeedbacks(d.feedbacks);
          if (Array.isArray(d.donations) && donations.length === 0) setDonations(d.donations);
        })
        .catch(() => {});

      if (auth.currentUser) {
        loadAdminFirestoreOverview()
          .then((overview) => {
            setFsUsersCount(overview.usersCount);
            setFsConvCount(overview.conversationsCount);
            if (overview.feedbacks.length > 0) setFeedbacks(overview.feedbacks);
            if (overview.donations.length > 0) setDonations(overview.donations);
            setContributions(overview.contributions);
          })
          .catch(() => {
            // Non-blocking if local admin token without Firebase session
          });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isPrivileged, isAdmin]);

  const handleSaveAppConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !isAdmin || savingConfig) return;
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/app-config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tickerTextAr,
          tickerTextEn,
          tickerEnabled,
          geminiModel,
          thinkingLevel,
        }),
      });
      const data = (await res.json()) as { config?: AppConfigState; error?: string };
      if (!res.ok || !data.config) {
        setStatusMessage(data.error || 'Failed to update settings.');
        return;
      }
      if (auth.currentUser) {
        await saveFirestoreAppConfig({
          adminUid: auth.currentUser.uid,
          tickerTextAr: data.config.tickerTextAr,
          tickerTextEn: data.config.tickerTextEn,
          tickerEnabled: data.config.tickerEnabled,
          geminiModel: data.config.geminiModel,
          thinkingLevel: data.config.thinkingLevel,
        });
      }
      onAppConfigUpdated(data.config);
      setStatusMessage(
        isAr
          ? 'تم حفظ إعدادات الشريط المتحرك ونموذج الذكاء الاصطناعي بنجاح.'
          : 'Ticker banner and AI runtime settings saved.'
      );
    } catch {
      setStatusMessage(isAr ? 'تعذر حفظ الإعدادات.' : 'Failed to save settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleVerifyLiveIntegrations = async () => {
    if (!token || verifyingLive) return;
    setVerifyingLive(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/integrations/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.integrations)) {
        setIntegrations(data.integrations as IntegrationStatus[]);
        setStatusMessage(
          isAr
            ? 'تم فحص الاتصال الحي بجميع الخدمات الخارجية المسجلة.'
            : 'Live connection probes completed for configured integrations.'
        );
      } else {
        setStatusMessage(data.error || 'Live verification failed.');
      }
    } finally {
      setVerifyingLive(false);
    }
  };

  const resetSourceForm = () => {
    setEditingEntryId(null);
    setTitleAr('');
    setTitleEn('');
    setSummaryAr('');
    setSummaryEn('');
    setArabicOriginal('');
    setSourceUrl('https://quran.com');
    setSectionSlug(sections[0]?.slug || 'annunciation-and-birth');
    setEvidenceType('history');
  };

  const handleStartEdit = (entry: KnowledgeEntry) => {
    setEditingEntryId(entry.id);
    setTitleAr(entry.title.ar);
    setTitleEn(entry.title.en);
    setSectionSlug(entry.sectionSlug);
    setEvidenceType(entry.evidenceType);
    setSummaryAr(entry.summary.ar);
    setSummaryEn(entry.summary.en);
    setSourceUrl(entry.sourceUrl);
    setArabicOriginal(entry.arabicOriginal || '');
    setStatusMessage(null);
  };

  const handleSubmitSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setStatusMessage(null);
    const isEdit = Boolean(editingEntryId);
    const url = isEdit
      ? `/api/admin/knowledge/${encodeURIComponent(editingEntryId!)}`
      : '/api/admin/knowledge';
    const res = await fetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: { ar: titleAr, en: titleEn || titleAr },
        summary: { ar: summaryAr, en: summaryEn || summaryAr },
        sectionSlug,
        evidenceType,
        arabicOriginal: arabicOriginal || undefined,
        sourceUrl,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      resetSourceForm();
      setStatusMessage(
        isEdit
          ? isAr
            ? 'تم تحديث المصدر العلمي بنجاح.'
            : 'Verified entry updated.'
          : isAr
          ? 'تمت إضافة المصدر الموثق بنجاح.'
          : 'Verified entry added.'
      );
      await onRefreshKnowledge();
    } else {
      setStatusMessage(data.error || 'Failed to save entry.');
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/admin/knowledge/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      await onRefreshKnowledge();
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    });
    if (res.ok) {
      const data = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === userId ? (data.user as PublicUser) : u)));
    }
  };

  const handleApproveContribution = async (id: string) => {
    await adminUpdateContributionClassification(id, 'verified');
    setContributions((prev) =>
      prev.map((c) => (c.id === id ? { ...c, classification: 'verified' } : c))
    );
  };

  const handleAckDonation = async (id: string) => {
    await adminAcknowledgeDonation(id);
    setDonations((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'acknowledged' } : d))
    );
  };

  const handleReviewFeedback = async (id: string) => {
    await adminMarkFeedbackReviewed(id);
    setFeedbacks((prev) => prev.map((f) => (f.id === id ? { ...f, status: 'reviewed' } : f)));
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 dark:border-[#243B61] pb-5">
        <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#0F294A] dark:text-[#F1F4FA]">
          {t.adminTitle}
        </h1>
        {!isPrivileged && (
          <div className="mt-4 p-5 rounded-xl border border-[#C9A227]/45 bg-[#FAF6EA] dark:bg-[#162742] space-y-4">
            <p className="text-sm text-[#0F294A] dark:text-[#F5E7B2]">
              {isAr
                ? 'لوحة الإدارة محمية بصلاحيات RBAC. يرجى تسجيل الدخول بحساب المدير المخول (mekoogk@gmail.com) عبر Google أو بحساب باحث.'
                : 'This Admin Dashboard is protected by RBAC. Sign in with the authorized admin Google account (mekoogk@gmail.com) or an administrator account.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 max-w-md">
              <div className="flex-1 min-w-[220px]">
                <GoogleAuthButton lang={lang} onSuccess={onAuthSuccess} />
              </div>
              <button
                type="button"
                onClick={onGoToSettings}
                className="px-4 py-2.5 text-xs font-medium rounded-lg border border-[#0F294A]/30 dark:border-[#2A426B] text-[#0F294A] dark:text-white cursor-pointer"
              >
                {t.signInTitle}
              </button>
            </div>
          </div>
        )}
      </div>

      {statusMessage && (
        <p className="p-3.5 rounded-lg border border-[#C9A227]/45 bg-[#FAF6EA] dark:bg-[#162742] text-sm text-[#0F294A] dark:text-[#F5E7B2]">
          {statusMessage}
        </p>
      )}

      {/* Real-Time Server & Firestore Telemetry (Admin Only) */}
      {isAdmin && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#B8860B] dark:text-[#E7C86B]" />
            <h2 className="text-lg font-bold text-[#0F294A] dark:text-white">
              {isAr ? 'مؤشرات الأداء الفعلية وقاعدة البيانات' : 'Live Runtime Telemetry & Aggregates'}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">{isAr ? 'إجمالي الطلبات' : 'Requests'}</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F294A] dark:text-white">
                {telemetry?.requestsTotal ?? 0}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">{isAr ? 'الأخطاء' : 'Failed'}</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-red-700 dark:text-red-300">
                {telemetry?.failedRequests ?? 0}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">{isAr ? 'متوسط TTFT' : 'Avg TTFT'}</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#B8860B] dark:text-[#E7C86B]">
                {telemetry?.avgTtftMs ?? 0}ms
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">{isAr ? 'متوسط الاستجابة' : 'Avg Response'}</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F294A] dark:text-white">
                {telemetry?.avgTotalMs ?? 0}ms
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">{isAr ? 'استعلامات Google' : 'Grounding Calls'}</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F294A] dark:text-[#9EC2F0]">
                {telemetry?.groundingCalls ?? 0}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33]">
              <p className="text-[11px] text-slate-500">
                {isAr ? 'مستخدمو / محادثات السحابة' : 'Cloud Users / Chats'}
              </p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F294A] dark:text-white">
                {fsUsersCount ?? users.length} / {fsConvCount ?? 0}
              </p>
            </div>
          </div>

          {telemetry && telemetry.recentErrors.length > 0 && (
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/20 space-y-2">
              <p className="text-xs font-semibold text-red-800 dark:text-red-200">
                {isAr ? 'سجل الأخطاء الأخيرة' : 'Recent Runtime Errors'}
              </p>
              <div className="space-y-1 text-xs font-mono-tabular text-red-700 dark:text-red-300">
                {telemetry.recentErrors.slice(0, 5).map((er) => (
                  <p key={er.id}>
                    [{er.route}] {er.code}: {er.message}
                  </p>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Non-Secret Runtime AI & Ticker Banner Controls (Admin Only) */}
      {isAdmin && (
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#B8860B] dark:text-[#E7C86B]" />
            <h2 className="text-lg font-bold text-[#0F294A] dark:text-white">
              {isAr ? 'إعدادات الشريط المتحرك ونموذج Gemini (غير سرية)' : 'Ticker Banner & Gemini Model Settings'}
            </h2>
          </div>

          <form onSubmit={handleSaveAppConfig} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cfg-ticker-ar" className="block text-xs font-medium mb-1">
                {isAr ? 'نص الشريط المتحرك (عربي)' : 'Ticker Banner Text (Arabic)'}
              </label>
              <input
                id="cfg-ticker-ar"
                type="text"
                value={tickerTextAr}
                onChange={(e) => setTickerTextAr(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="cfg-ticker-en" className="block text-xs font-medium mb-1">
                {isAr ? 'نص الشريط المتحرك (إنجليزي)' : 'Ticker Banner Text (English)'}
              </label>
              <input
                id="cfg-ticker-en"
                type="text"
                value={tickerTextEn}
                onChange={(e) => setTickerTextEn(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="cfg-model" className="block text-xs font-medium mb-1">
                {isAr ? 'نموذج Gemini النشط' : 'Active Gemini Model'}
              </label>
              <select
                id="cfg-model"
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              >
                {allowedModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cfg-thinking" className="block text-xs font-medium mb-1">
                {isAr ? 'مستوى التحليل (Thinking Level)' : 'Reasoning / Thinking Level'}
              </label>
              <select
                id="cfg-thinking"
                value={thinkingLevel}
                onChange={(e) => setThinkingLevel(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              >
                <option value="LOW">LOW (Fastest TTFT)</option>
                <option value="MEDIUM">MEDIUM (Balanced)</option>
                <option value="HIGH">HIGH (Deep Research)</option>
              </select>
            </div>
            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={tickerEnabled}
                  onChange={(e) => setTickerEnabled(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{isAr ? 'تفعيل الشريط الإعلاني المتحرك' : 'Enable Ticker Banner'}</span>
              </label>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0F294A] hover:bg-[#143461] text-white cursor-pointer disabled:opacity-50"
              >
                {savingConfig ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* External Service Integrations Health */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F294A] dark:text-slate-100">
            {t.integrationsTitle}
          </h2>
          {isPrivileged && (
            <button
              type="button"
              onClick={() => void handleVerifyLiveIntegrations()}
              disabled={verifyingLive}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#0F294A] text-white hover:bg-[#143461] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingLive ? 'animate-spin' : ''}`} />
              <span>
                {verifyingLive
                  ? isAr
                    ? 'جاري الفحص...'
                    : 'Verifying...'
                  : isAr
                  ? 'فحص الاتصال الحي'
                  : 'Verify Live Connections'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {integrations.map((svc) => {
            const Icon =
              svc.status === 'connected'
                ? CheckCircle2
                : svc.status === 'error'
                ? XCircle
                : AlertTriangle;
            const statusColor =
              svc.status === 'connected'
                ? 'text-emerald-700 dark:text-emerald-300'
                : svc.status === 'error'
                ? 'text-red-700 dark:text-red-300'
                : 'text-[#B8860B] dark:text-[#E7C86B]';

            return (
              <div
                key={svc.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0F294A] dark:text-slate-100">
                    {svc.name}
                  </span>
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${statusColor}`}>
                    <Icon className="w-4 h-4" />
                    <span>{svc.status}</span>
                  </span>
                </div>
                {svc.envVar && (
                  <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {svc.envVar}
                  </p>
                )}
                {svc.message && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {svc.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Firestore User Contributions, Feedback & Donations Review (Admin) */}
      {isAdmin && (contributions.length > 0 || feedbacks.length > 0 || donations.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-3">
            <h3 className="text-sm font-bold text-[#0F294A] dark:text-white">
              {isAr ? 'مقترحات المستخدمين للمراجعة' : 'User Contributions'} ({contributions.length})
            </h3>
            {contributions.map((c) => (
              <div key={c.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0A1322] text-xs space-y-1.5">
                <p className="font-semibold text-[#0F294A] dark:text-white">{c.titleAr}</p>
                <p className="text-slate-500 line-clamp-2">{c.contentAr}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono-tabular text-[#B8860B]">{c.classification}</span>
                  {c.classification !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => void handleApproveContribution(c.id)}
                      className="text-[#0F294A] dark:text-[#9EC2F0] underline cursor-pointer"
                    >
                      {isAr ? 'اعتماد كمعلومة موثقة' : 'Approve Verified'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-3">
            <h3 className="text-sm font-bold text-[#0F294A] dark:text-white">
              {isAr ? 'تقييمات المستخدمين' : 'User Feedback'} ({feedbacks.length})
            </h3>
            {feedbacks.map((f) => (
              <div key={f.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0A1322] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{f.rating}</span>
                  <span className="text-slate-400">{f.status}</span>
                </div>
                {f.comment && <p className="text-slate-600 dark:text-slate-300">{f.comment}</p>}
                {f.status !== 'reviewed' && auth.currentUser && (
                  <button
                    type="button"
                    onClick={() => void handleReviewFeedback(f.id)}
                    className="text-[#0F294A] dark:text-[#9EC2F0] underline cursor-pointer"
                  >
                    {isAr ? 'تحديد كمُراجع' : 'Mark Reviewed'}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-3">
            <h3 className="text-sm font-bold text-[#0F294A] dark:text-white">
              {isAr ? 'إشعارات المساهمة والدعم' : 'Declared Support Notes'} ({donations.length})
            </h3>
            {donations.map((d) => (
              <div key={d.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0A1322] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{d.donorName}</span>
                  <span className="text-[#B8860B]">{d.status}</span>
                </div>
                {d.referenceNote && <p className="text-slate-600 dark:text-slate-300">{d.referenceNote}</p>}
                {d.status !== 'acknowledged' && auth.currentUser && (
                  <button
                    type="button"
                    onClick={() => void handleAckDonation(d.id)}
                    className="text-[#0F294A] dark:text-[#9EC2F0] underline cursor-pointer"
                  >
                    {isAr ? 'تأكيد الاستلام' : 'Acknowledge'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add / Edit Verified Source Form */}
      {isPrivileged && (
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#0F294A] dark:text-slate-100">
              {editingEntryId
                ? `${isAr ? 'تعديل المصدر الموثق' : 'Edit Verified Entry'}: ${editingEntryId}`
                : t.addSourceTitle}
            </h2>
            {editingEntryId && (
              <button
                type="button"
                onClick={resetSourceForm}
                className="px-3 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-[#2A426B] cursor-pointer"
              >
                {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
              </button>
            )}
          </div>
          <form onSubmit={handleSubmitSource} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="src-title-ar" className="block text-xs font-medium mb-1">
                {isAr ? 'العنوان بالعربية' : 'Title (Arabic)'}
              </label>
              <input
                id="src-title-ar"
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="src-title-en" className="block text-xs font-medium mb-1">
                {isAr ? 'العنوان بالإنجليزية' : 'Title (English)'}
              </label>
              <input
                id="src-title-en"
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="src-section" className="block text-xs font-medium mb-1">
                {isAr ? 'القسم العلمي' : 'Module'}
              </label>
              <select
                id="src-section"
                value={sectionSlug}
                onChange={(e) => setSectionSlug(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              >
                {sections.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {pickLocalized(s.title, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="src-type" className="block text-xs font-medium mb-1">
                {isAr ? 'نوع الدليل' : 'Evidence Type'}
              </label>
              <select
                id="src-type"
                value={evidenceType}
                onChange={(e) => setEvidenceType(e.target.value as EvidenceType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              >
                <option value="quran">{t.evidenceQuran}</option>
                <option value="tafsir">{t.evidenceTafsir}</option>
                <option value="hadith">{t.evidenceHadith}</option>
                <option value="paul">{t.evidencePaul}</option>
                <option value="history">{t.evidenceHistory}</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="src-arabic-orig" className="block text-xs font-medium mb-1">
                {t.arabicOriginalLabel} ({isAr ? 'اختياري' : 'Optional'})
              </label>
              <textarea
                id="src-arabic-orig"
                rows={2}
                value={arabicOriginal}
                onChange={(e) => setArabicOriginal(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="src-summary-ar" className="block text-xs font-medium mb-1">
                {isAr ? 'الخلاصة الموثقة (عربي)' : 'Verified Summary (Arabic)'}
              </label>
              <textarea
                id="src-summary-ar"
                rows={3}
                required
                value={summaryAr}
                onChange={(e) => setSummaryAr(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div>
              <label htmlFor="src-summary-en" className="block text-xs font-medium mb-1">
                {isAr ? 'الخلاصة الموثقة (إنجليزي)' : 'Verified Summary (English)'}
              </label>
              <textarea
                id="src-summary-en"
                rows={3}
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="src-url" className="block text-xs font-medium mb-1">
                {t.sourceLabel} (URL)
              </label>
              <input
                id="src-url"
                type="url"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0F294A] text-white hover:bg-[#143461] cursor-pointer"
              >
                {editingEntryId
                  ? isAr
                    ? 'حفظ التعديلات'
                    : 'Save Changes'
                  : t.addSourceTitle}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Knowledge Inventory Table (Admin) */}
      {isAdmin && (
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-4">
          <h2 className="text-lg font-bold text-[#0F294A] dark:text-slate-100">
            {isAr ? 'سجل المصادر العلمية' : 'Knowledge Entries Inventory'} ({entries.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#243B61] text-slate-500 dark:text-slate-400">
                  <th className="py-2 text-start">ID</th>
                  <th className="py-2 text-start">{isAr ? 'العنوان' : 'Title'}</th>
                  <th className="py-2 text-start">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="py-2 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E3254]">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 font-mono-tabular text-slate-500">{entry.id}</td>
                    <td className="py-2.5 font-medium text-[#0F294A] dark:text-slate-100">
                      {pickLocalized(entry.title, lang)}
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400">{entry.evidenceType}</td>
                    <td className="py-2.5 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          aria-label={`Edit ${entry.id}`}
                          className="inline-flex items-center gap-1 text-[#0F294A] dark:text-[#9EC2F0] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(entry.id)}
                          aria-label={`Delete ${entry.id}`}
                          className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* User Role Management (Admin) */}
      {isAdmin && (
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#111E33] space-y-4">
          <h2 className="text-lg font-bold text-[#0F294A] dark:text-slate-100">
            {t.usersTitle} ({users.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#243B61] text-slate-500 dark:text-slate-400">
                  <th className="py-2 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                  <th className="py-2 text-start">Email</th>
                  <th className="py-2 text-start">{isAr ? 'الصلاحية' : 'Role'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E3254]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 font-medium">{u.name}</td>
                    <td className="py-2.5 font-mono-tabular">{u.email}</td>
                    <td className="py-2.5">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role}
                        onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-[#2A426B] bg-[#FBFBF8] dark:bg-[#0A1322]"
                      >
                        <option value="admin">admin</option>
                        <option value="researcher">researcher</option>
                        <option value="user">user</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
