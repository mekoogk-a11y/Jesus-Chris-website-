import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  MessageSquare,
  Pencil,
  RefreshCw,
  Settings,
  Trash2,
  Users,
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
import type {
  AuthorProfile,
  BookComment,
  CopyrightStatus,
  EpistemologyTier,
  LibraryBook,
  LibraryCategoryId,
  LibraryCategoryMeta,
  ResearchPaper,
  ResearchReviewStatus,
} from '../types/library.ts';
import { pickLocalized, type UiDictionary } from '../lib/i18n/translations.ts';
import { LIBRARY_CATEGORIES } from '../lib/library/booksData.ts';
import {
  getCategoryShortCode,
  getEpistemologyTierLabel,
  getReviewStatusLabel,
  getRoleDisplayLabel,
  isArabicLocale,
} from '../lib/library/labels.ts';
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
  books?: LibraryBook[];
  authors?: AuthorProfile[];
  papers?: ResearchPaper[];
  categories?: LibraryCategoryMeta[];
  appConfig: AppConfigState;
  allowedModels: string[];
  onAppConfigUpdated: (cfg: AppConfigState) => void;
  onRefreshKnowledge: () => Promise<void>;
  onRefreshLibrary?: () => Promise<void>;
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onGoToSettings: () => void;
}

type AdminSubTab = 'overview' | 'books' | 'research' | 'comments' | 'knowledge' | 'users';

export function AdminView({
  lang,
  t,
  user,
  token,
  sections,
  entries,
  books = [],
  authors = [],
  papers = [],
  categories = LIBRARY_CATEGORIES,
  appConfig,
  allowedModels,
  onAppConfigUpdated,
  onRefreshKnowledge,
  onRefreshLibrary,
  onAuthSuccess,
  onGoToSettings,
}: AdminViewProps) {
  const isAr = isArabicLocale(lang);
  const isAdmin = user?.role === 'admin';
  const isEditorOrAdmin = user?.role === 'admin' || user?.role === 'editor';
  const isPrivileged = Boolean(
    user && (user.role === 'admin' || user.role === 'editor' || user.role === 'researcher')
  );

  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>('overview');
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [fsUsersCount, setFsUsersCount] = useState<number | null>(null);
  const [fsConvCount, setFsConvCount] = useState<number | null>(null);
  const [contributions, setContributions] = useState<UserContributionItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [adminPapers, setAdminPapers] = useState<ResearchPaper[]>(papers);
  const [adminComments, setAdminComments] = useState<BookComment[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [verifyingLive, setVerifyingLive] = useState(false);

  // Runtime AppSettings & Ticker
  const [tickerTextAr, setTickerTextAr] = useState(appConfig.tickerTextAr);
  const [tickerTextEn, setTickerTextEn] = useState(appConfig.tickerTextEn);
  const [tickerEnabled, setTickerEnabled] = useState(appConfig.tickerEnabled);
  const [geminiModel, setGeminiModel] = useState(appConfig.geminiModel);
  const [thinkingLevel, setThinkingLevel] = useState<'LOW' | 'MEDIUM' | 'HIGH'>(
    appConfig.thinkingLevel
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // Add Book Form State
  const [bkTitleAr, setBkTitleAr] = useState('');
  const [bkTitleEn, setBkTitleEn] = useState('');
  const [bkAuthorAr, setBkAuthorAr] = useState('');
  const [bkCat, setBkCat] = useState<LibraryCategoryId>('A');
  const [bkTier, setBkTier] = useState<EpistemologyTier>('commentaries');
  const [bkCopyright, setBkCopyright] = useState<CopyrightStatus>('public_domain_open');
  const [bkDownloadAllowed, setBkDownloadAllowed] = useState(true);
  const [bkEdition, setBkEdition] = useState('');
  const [bkDescription, setBkDescription] = useState('');
  const [bkChapterTitle, setBkChapterTitle] = useState('');
  const [bkPageContent, setBkPageContent] = useState('');

  // Add Author Form State
  const [auNameAr, setAuNameAr] = useState('');
  const [auNameEn, setAuNameEn] = useState('');
  const [auEraAr, setAuEraAr] = useState('');
  const [auBioAr, setAuBioAr] = useState('');

  // Add / Edit Verified Source Entry State
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [sectionSlug, setSectionSlug] = useState(sections[0]?.slug || 'annunciation-and-birth');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('history');
  const [summaryAr, setSummaryAr] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [sourceUrl, setSourceUrl] = useState('https://quran.com');
  const [arabicOriginal, setArabicOriginal] = useState('');

  useEffect(() => {
    if (papers.length > 0 && adminPapers.length === 0) {
      setAdminPapers(papers);
    }
  }, [papers, adminPapers.length]);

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

    fetch('/api/admin/research/papers', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d: { papers?: ResearchPaper[] }) => {
        if (Array.isArray(d.papers)) setAdminPapers(d.papers);
      })
      .catch(() => {});

    if (isEditorOrAdmin) {
      fetch('/api/admin/library/comments', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((d: { comments?: BookComment[] }) => {
          if (Array.isArray(d.comments)) setAdminComments(d.comments);
        })
        .catch(() => {});
    }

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
        .then(
          (d: {
            telemetry?: TelemetrySnapshot;
            feedbacks?: FeedbackRecord[];
            donations?: DonationRecord[];
          }) => {
            if (d.telemetry) setTelemetry(d.telemetry);
            if (Array.isArray(d.feedbacks) && feedbacks.length === 0) setFeedbacks(d.feedbacks);
            if (Array.isArray(d.donations) && donations.length === 0) setDonations(d.donations);
          }
        )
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
          .catch(() => {});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isPrivileged, isEditorOrAdmin, isAdmin]);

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

  const handleAddBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !isEditorOrAdmin) return;
    setStatusMessage(null);
    const res = await fetch('/api/admin/library/books', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        titleAr: bkTitleAr,
        titleEn: bkTitleEn || bkTitleAr,
        authorNameAr: bkAuthorAr,
        categoryId: bkCat,
        epistemologyTier: bkTier,
        copyrightStatus: bkCopyright,
        downloadAllowed: bkCopyright === 'public_domain_open' && bkDownloadAllowed,
        editionInfo: bkEdition || undefined,
        descriptionAr: bkDescription,
        chapterTitleAr: bkChapterTitle || undefined,
        pageContentAr: bkPageContent || bkDescription,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBkTitleAr('');
      setBkTitleEn('');
      setBkAuthorAr('');
      setBkEdition('');
      setBkDescription('');
      setBkChapterTitle('');
      setBkPageContent('');
      setStatusMessage(isAr ? 'تمت إضافة الكتاب إلى المكتبة الرقمية.' : 'Book added to library.');
      if (onRefreshLibrary) await onRefreshLibrary();
    } else {
      setStatusMessage(data?.error || 'Failed to add book.');
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/admin/library/books/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setStatusMessage(isAr ? 'تم حذف الكتاب.' : 'Book removed.');
      if (onRefreshLibrary) await onRefreshLibrary();
    }
  };

  const handleAddAuthor = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !isEditorOrAdmin) return;
    setStatusMessage(null);
    const res = await fetch('/api/admin/library/authors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nameAr: auNameAr,
        nameEn: auNameEn || auNameAr,
        eraAr: auEraAr || undefined,
        bioAr: auBioAr,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAuNameAr('');
      setAuNameEn('');
      setAuEraAr('');
      setAuBioAr('');
      setStatusMessage(isAr ? 'تمت إضافة بطاقة المؤلف بنجاح.' : 'Author profile created.');
      if (onRefreshLibrary) await onRefreshLibrary();
    } else {
      setStatusMessage(data?.error || 'Failed to add author.');
    }
  };

  const handleReviewPaper = async (paperId: string, reviewStatus: ResearchReviewStatus) => {
    if (!token || !isEditorOrAdmin) return;
    const res = await fetch(`/api/research/papers/${encodeURIComponent(paperId)}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reviewStatus }),
    });
    const data = (await res.json()) as { paper?: ResearchPaper };
    if (res.ok && data.paper) {
      setAdminPapers((prev) => prev.map((p) => (p.id === paperId ? data.paper! : p)));
      setStatusMessage(
        isAr
          ? `تم تحديث حالة التحكيم للورقة إلى: ${getReviewStatusLabel(reviewStatus, lang).label}`
          : `Paper status updated to ${reviewStatus}.`
      );
      if (onRefreshLibrary) await onRefreshLibrary();
    }
  };

  const handleDeletePaper = async (paperId: string) => {
    if (!token || !isAdmin) return;
    const res = await fetch(`/api/admin/research/papers/${encodeURIComponent(paperId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setAdminPapers((prev) => prev.filter((p) => p.id !== paperId));
      if (onRefreshLibrary) await onRefreshLibrary();
    }
  };

  const handleToggleCommentStatus = async (comment: BookComment) => {
    if (!token || !isEditorOrAdmin) return;
    const nextStatus = comment.status === 'published' ? 'hidden' : 'published';
    const res = await fetch(`/api/admin/library/comments/${encodeURIComponent(comment.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = (await res.json()) as { comment?: BookComment };
    if (res.ok && data.comment) {
      setAdminComments((prev) => prev.map((c) => (c.id === comment.id ? data.comment! : c)));
    }
  };

  const handleDeleteComment = async (id: string) => {
    if (!token || !isEditorOrAdmin) return;
    const res = await fetch(`/api/admin/library/comments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setAdminComments((prev) => prev.filter((c) => c.id !== id));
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
    setActiveSubTab('knowledge');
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
      setStatusMessage(
        isAr ? 'تم تحديث صلاحية المستخدم بنجاح.' : 'User role updated successfully.'
      );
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

  const subTabs: { id: AdminSubTab; label: string; show: boolean }[] = [
    { id: 'overview', label: isAr ? 'نظرة عامة والتقارير' : 'Overview & Config', show: true },
    { id: 'books', label: isAr ? `الكتب والمؤلفون (${books.length})` : `Books & Authors (${books.length})`, show: isEditorOrAdmin },
    { id: 'research', label: isAr ? `تحكيم البحوث (${adminPapers.length})` : `Peer Review (${adminPapers.length})`, show: isPrivileged },
    { id: 'comments', label: isAr ? `التعليقات (${adminComments.length})` : `Comments (${adminComments.length})`, show: isEditorOrAdmin },
    { id: 'knowledge', label: isAr ? `الموسوعة (${entries.length})` : `Knowledge (${entries.length})`, show: isPrivileged },
    { id: 'users', label: isAr ? `الصلاحيات (4 أدوار)` : 'Users & 4 Roles', show: isAdmin },
  ];

  return (
    <div className="space-y-6" data-testid="admin-console-view">
      {/* Header + Role Badge + Auth Prompt */}
      <div className="border-b border-[#E7E4DC] dark:border-emerald-900/60 pb-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
              {isAr
                ? 'مركز التحرير العلمي وإدارة المنصة (RBAC: Administrator · Editor · Researcher · Reader)'
                : 'Editorial & Platform Management Console (RBAC)'}
            </p>
            <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {t.adminTitle}
            </h1>
          </div>
          {user && (
            <span className="text-xs font-semibold text-[#064E3B] dark:text-[#6EE7B7] border border-[#064E3B]/30 dark:border-emerald-700 px-3 py-1.5 rounded-lg bg-[#ECFDF5]/60 dark:bg-emerald-950/30">
              {getRoleDisplayLabel(user.role, lang)}
            </span>
          )}
        </div>

        {!isPrivileged && (
          <div className="p-5 rounded-xl border border-[#B68D40]/45 bg-[#FAF6EA] dark:bg-[#0D1D17] space-y-4">
            <p className="text-sm text-[#064E3B] dark:text-[#E5C76B]">
              {isAr
                ? 'لوحة الإدارة والتحرير محمية بصلاحيات RBAC. يرجى تسجيل الدخول بحساب المدير (mekoogk@gmail.com) أو المحرر العلمي أو الباحث.'
                : 'This console is protected by RBAC. Sign in with Administrator, Editor, or Researcher credentials.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 max-w-md">
              <div className="flex-1 min-w-[220px]">
                <GoogleAuthButton lang={lang} onSuccess={onAuthSuccess} />
              </div>
              <button
                type="button"
                onClick={onGoToSettings}
                className="px-4 py-2.5 text-xs font-medium rounded-lg border border-[#064E3B]/30 dark:border-emerald-800 text-[#064E3B] dark:text-white cursor-pointer"
              >
                {t.signInTitle}
              </button>
            </div>
          </div>
        )}

        {/* Sub-Tabs Navigation */}
        <div
          role="tablist"
          className="flex flex-wrap items-center gap-1.5 pt-1"
          aria-label={isAr ? 'أقسام لوحة الإدارة' : 'Admin Sections'}
        >
          {subTabs
            .filter((st) => st.show)
            .map((st) => {
              const active = activeSubTab === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSubTab(st.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#064E3B] text-white border-[#064E3B]'
                      : 'bg-white dark:bg-[#0D1D17] text-[#57534E] dark:text-[#D6D3CD] border-[#E7E4DC] dark:border-emerald-900/60 hover:border-[#B68D40]'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
        </div>
      </div>

      {statusMessage && (
        <p className="p-3.5 rounded-lg border border-[#B68D40]/45 bg-[#FAF6EA] dark:bg-[#0D1D17] text-sm text-[#064E3B] dark:text-[#E5C76B]">
          {statusMessage}
        </p>
      )}

      {/* SUBTAB 1: OVERVIEW, TELEMETRY, SETTINGS & INTEGRATIONS */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6">
          {isAdmin && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#B68D40] dark:text-[#E5C76B]" />
                <h2 className="text-lg font-bold text-[#064E3B] dark:text-white">
                  {isAr ? 'مؤشرات الأداء الفعلية وقاعدة البيانات' : 'Live Runtime Telemetry & Aggregates'}
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'إجمالي الطلبات' : 'Requests'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-[#064E3B] dark:text-white">
                    {telemetry?.requestsTotal ?? 0}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'الأخطاء' : 'Failed'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-red-700 dark:text-red-300">
                    {telemetry?.failedRequests ?? 0}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'متوسط TTFT' : 'Avg TTFT'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-[#B68D40] dark:text-[#E5C76B]">
                    {telemetry?.avgTtftMs ?? 0}ms
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'متوسط الاستجابة' : 'Avg Response'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-[#064E3B] dark:text-white">
                    {telemetry?.avgTotalMs ?? 0}ms
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'الكتب والأبحاث' : 'Books / Papers'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-[#047857] dark:text-[#6EE7B7]">
                    {books.length} / {adminPapers.length}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
                  <p className="text-[11px] text-[#57534E] dark:text-[#D6D3CD]">
                    {isAr ? 'مستخدمو / محادثات السحابة' : 'Cloud Users / Chats'}
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono-tabular text-[#064E3B] dark:text-white">
                    {fsUsersCount ?? users.length} / {fsConvCount ?? 0}
                  </p>
                </div>
              </div>
            </section>
          )}

          {isAdmin && (
            <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#B68D40] dark:text-[#E5C76B]" />
                <h2 className="text-lg font-bold text-[#064E3B] dark:text-white">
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
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                      className="rounded border-stone-300"
                    />
                    <span>{isAr ? 'تفعيل الشريط الإعلاني المتحرك' : 'Enable Ticker Banner'}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* External Integrations Health */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#064E3B] dark:text-[#F5F2EA]">
                {t.integrationsTitle}
              </h2>
              {isPrivileged && (
                <button
                  type="button"
                  onClick={() => void handleVerifyLiveIntegrations()}
                  disabled={verifyingLive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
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
                    : 'text-[#B68D40] dark:text-[#E5C76B]';

                return (
                  <div
                    key={svc.id}
                    className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#064E3B] dark:text-[#F5F2EA]">
                        {svc.name}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-xs font-medium ${statusColor}`}>
                        <Icon className="w-4 h-4" />
                        <span>{svc.status}</span>
                      </span>
                    </div>
                    {svc.envVar && (
                      <p className="text-xs font-mono-tabular text-[#57534E] dark:text-[#D6D3CD]">
                        {svc.envVar}
                      </p>
                    )}
                    {svc.message && (
                      <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
                        {svc.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {isAdmin && (contributions.length > 0 || feedbacks.length > 0 || donations.length > 0) && (
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-3">
                <h3 className="text-sm font-bold text-[#064E3B] dark:text-white">
                  {isAr ? 'مقترحات المستخدمين للمراجعة' : 'User Contributions'} ({contributions.length})
                </h3>
                {contributions.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#07130F] text-xs space-y-1.5">
                    <p className="font-semibold text-[#064E3B] dark:text-white">{c.titleAr}</p>
                    <p className="text-[#57534E] line-clamp-2">{c.contentAr}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono-tabular text-[#B68D40]">{c.classification}</span>
                      {c.classification !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleApproveContribution(c.id)}
                          className="text-[#064E3B] dark:text-[#6EE7B7] underline cursor-pointer"
                        >
                          {isAr ? 'اعتماد كمعلومة موثقة' : 'Approve Verified'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-3">
                <h3 className="text-sm font-bold text-[#064E3B] dark:text-white">
                  {isAr ? 'تقييمات المستخدمين' : 'User Feedback'} ({feedbacks.length})
                </h3>
                {feedbacks.map((f) => (
                  <div key={f.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#07130F] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{f.rating}</span>
                      <span className="text-[#78716C]">{f.status}</span>
                    </div>
                    {f.comment && <p className="text-[#57534E] dark:text-[#D6D3CD]">{f.comment}</p>}
                    {f.status !== 'reviewed' && auth.currentUser && (
                      <button
                        type="button"
                        onClick={() => void handleReviewFeedback(f.id)}
                        className="text-[#064E3B] dark:text-[#6EE7B7] underline cursor-pointer"
                      >
                        {isAr ? 'تحديد كمُراجع' : 'Mark Reviewed'}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-3">
                <h3 className="text-sm font-bold text-[#064E3B] dark:text-white">
                  {isAr ? 'إشعارات المساهمة والدعم' : 'Declared Support Notes'} ({donations.length})
                </h3>
                {donations.map((d) => (
                  <div key={d.id} className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#07130F] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{d.donorName}</span>
                      <span className="text-[#B68D40]">{d.status}</span>
                    </div>
                    {d.referenceNote && <p className="text-[#57534E] dark:text-[#D6D3CD]">{d.referenceNote}</p>}
                    {d.status !== 'acknowledged' && auth.currentUser && (
                      <button
                        type="button"
                        onClick={() => void handleAckDonation(d.id)}
                        className="text-[#064E3B] dark:text-[#6EE7B7] underline cursor-pointer"
                      >
                        {isAr ? 'تأكيد الاستلام' : 'Acknowledge'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SUBTAB 2: BOOKS & AUTHORS MANAGEMENT (ADMIN / EDITOR) */}
      {activeSubTab === 'books' && isEditorOrAdmin && (
        <div className="space-y-6">
          <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
            <h2 className="text-lg font-bold text-[#064E3B] dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#B68D40]" />
              <span>{isAr ? 'إضافة كتاب جديد إلى المكتبة الإسلامية' : 'Add Book to Digital Library'}</span>
            </h2>
            <form onSubmit={handleAddBook} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-bk-title-ar" className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان الكتاب (عربي)' : 'Book Title (Arabic)'}
                </label>
                <input
                  id="adm-bk-title-ar"
                  type="text"
                  required
                  value={bkTitleAr}
                  onChange={(e) => setBkTitleAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-title-en" className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان الكتاب (إنجليزي)' : 'Book Title (English)'}
                </label>
                <input
                  id="adm-bk-title-en"
                  type="text"
                  value={bkTitleEn}
                  onChange={(e) => setBkTitleEn(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-author" className="block text-xs font-medium mb-1">
                  {isAr ? 'اسم المؤلف' : 'Author Name'}
                </label>
                <input
                  id="adm-bk-author"
                  type="text"
                  required
                  value={bkAuthorAr}
                  onChange={(e) => setBkAuthorAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-edition" className="block text-xs font-medium mb-1">
                  {isAr ? 'الطبعة والتحقيق' : 'Edition Info'}
                </label>
                <input
                  id="adm-bk-edition"
                  type="text"
                  value={bkEdition}
                  onChange={(e) => setBkEdition(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-cat" className="block text-xs font-medium mb-1">
                  {isAr ? 'القسم (A–G)' : 'Category (A–G)'}
                </label>
                <select
                  id="adm-bk-cat"
                  value={bkCat}
                  onChange={(e) => setBkCat(e.target.value as LibraryCategoryId)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCategoryShortCode(c.id, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="adm-bk-tier" className="block text-xs font-medium mb-1">
                  {isAr ? 'المرتبة المعرفية (5 طبقات)' : 'Epistemological Tier'}
                </label>
                <select
                  id="adm-bk-tier"
                  value={bkTier}
                  onChange={(e) => setBkTier(e.target.value as EpistemologyTier)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                >
                  {(
                    [
                      'primary_sources',
                      'commentaries',
                      'modern_studies',
                      'unrefereed_research',
                      'user_contributions',
                    ] as EpistemologyTier[]
                  ).map((tier) => (
                    <option key={tier} value={tier}>
                      {getEpistemologyTierLabel(tier, lang).label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="adm-bk-copy" className="block text-xs font-medium mb-1">
                  {isAr ? 'حالة حقوق النشر' : 'Copyright Policy'}
                </label>
                <select
                  id="adm-bk-copy"
                  value={bkCopyright}
                  onChange={(e) => setBkCopyright(e.target.value as CopyrightStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                >
                  <option value="public_domain_open">
                    {isAr ? 'متاح للقراءة والتحميل' : 'Open Heritage (Download Allowed)'}
                  </option>
                  <option value="licensed_read_only">
                    {isAr ? 'قراءة داخل القارئ فقط (التحميل محظور)' : 'Licensed Read-Only'}
                  </option>
                  <option value="copyrighted_restricted">
                    {isAr ? 'محفوظ الحقوق (منع التحميل)' : 'Copyright Restricted'}
                  </option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={bkCopyright !== 'public_domain_open'}
                    checked={bkCopyright === 'public_domain_open' && bkDownloadAllowed}
                    onChange={(e) => setBkDownloadAllowed(e.target.checked)}
                  />
                  <span>{isAr ? 'السماح بتنزيل الكتاب' : 'Allow Direct Download'}</span>
                </label>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="adm-bk-desc" className="block text-xs font-medium mb-1">
                  {isAr ? 'وصف الكتاب' : 'Description'}
                </label>
                <textarea
                  id="adm-bk-desc"
                  rows={2}
                  required
                  value={bkDescription}
                  onChange={(e) => setBkDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-ch" className="block text-xs font-medium mb-1">
                  {isAr ? 'عنوان الفصل الأول' : 'Initial Chapter Title'}
                </label>
                <input
                  id="adm-bk-ch"
                  type="text"
                  value={bkChapterTitle}
                  onChange={(e) => setBkChapterTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div>
                <label htmlFor="adm-bk-page" className="block text-xs font-medium mb-1">
                  {isAr ? 'نص الصفحة الأولى للقارئ الرقمي' : 'First Page Content'}
                </label>
                <input
                  id="adm-bk-page"
                  type="text"
                  value={bkPageContent}
                  onChange={(e) => setBkPageContent(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer"
                >
                  {isAr ? 'نشر الكتاب في المكتبة' : 'Publish Book'}
                </button>
              </div>
            </form>
          </section>

          {/* Add Author Form */}
          <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
            <h2 className="text-base font-bold text-[#064E3B] dark:text-white">
              {isAr ? `إضافة سيرة مؤلف / محقق (${authors.length} مسجلين)` : `Add Author Profile (${authors.length})`}
            </h2>
            <form onSubmit={handleAddAuthor} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={auNameAr}
                onChange={(e) => setAuNameAr(e.target.value)}
                placeholder={isAr ? 'اسم المؤلف بالعربية...' : 'Author Name (AR)...'}
                className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
              />
              <input
                type="text"
                value={auNameEn}
                onChange={(e) => setAuNameEn(e.target.value)}
                placeholder={isAr ? 'الاسم بالإنجليزية...' : 'Author Name (EN)...'}
                className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
              />
              <input
                type="text"
                value={auEraAr}
                onChange={(e) => setAuEraAr(e.target.value)}
                placeholder={isAr ? 'العصر / التخصص (مثال: 661–728 هـ)' : 'Era / Specialty...'}
                className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
              />
              <textarea
                rows={2}
                required
                value={auBioAr}
                onChange={(e) => setAuBioAr(e.target.value)}
                placeholder={isAr ? 'الترجمة المختصرة والمنهج العلمي...' : 'Scholarly biography...'}
                className="md:col-span-3 px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
              />
              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
                >
                  {isAr ? 'حفظ بطاقة المؤلف' : 'Save Author Profile'}
                </button>
              </div>
            </form>
          </section>

          {/* Books Inventory Table */}
          <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
            <h2 className="text-base font-bold text-[#064E3B] dark:text-white">
              {isAr ? 'سجل الكتب والمصنفات التراثية' : 'Books Inventory'} ({books.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-[#E7E4DC] dark:border-emerald-900/60 text-[#57534E] dark:text-[#D6D3CD]">
                    <th className="py-2 text-start">{isAr ? 'العنوان' : 'Title'}</th>
                    <th className="py-2 text-start">{isAr ? 'المؤلف' : 'Author'}</th>
                    <th className="py-2 text-start">{isAr ? 'القسم' : 'Cat'}</th>
                    <th className="py-2 text-start">{isAr ? 'الحقوق' : 'Download'}</th>
                    <th className="py-2 text-start">{isAr ? 'القراءات' : 'Reads'}</th>
                    {isAdmin && <th className="py-2 text-end">{isAr ? 'حذف' : 'Delete'}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E4DC] dark:divide-emerald-950/80">
                  {books.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 font-semibold text-[#064E3B] dark:text-white">
                        {pickLocalized(b.title, lang)}
                      </td>
                      <td className="py-2.5 text-[#57534E] dark:text-[#D6D3CD]">
                        {pickLocalized(b.authorName, lang)}
                      </td>
                      <td className="py-2.5 font-mono-tabular">{b.categoryId}</td>
                      <td className="py-2.5">
                        {b.downloadAllowed
                          ? isAr
                            ? 'مسموح'
                            : 'Open'
                          : isAr
                          ? 'مقفل'
                          : 'Locked'}
                      </td>
                      <td className="py-2.5 font-mono-tabular">{b.readCount}</td>
                      {isAdmin && (
                        <td className="py-2.5 text-end">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBook(b.id)}
                            aria-label={`Delete book ${b.id}`}
                            className="text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUBTAB 3: PEER REVIEW & RESEARCH APPROVAL WORKFLOW */}
      {activeSubTab === 'research' && isPrivileged && (
        <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-[#B68D40]" />
            <h2 className="text-lg font-bold text-[#064E3B] dark:text-white">
              {isAr ? 'تحكيم ومراجعة الأبحاث الأكاديمية' : 'Academic Peer-Review Queue'} ({adminPapers.length})
            </h2>
          </div>

          <div className="space-y-3">
            {adminPapers.map((p) => {
              const statusMeta = getReviewStatusLabel(p.reviewStatus, lang);
              return (
                <div
                  key={p.id}
                  className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#07130F] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className={statusMeta.toneClass}>{statusMeta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#57534E] dark:text-[#D6D3CD]">
                        {getCategoryShortCode(p.categoryId, lang)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#064E3B] dark:text-white">
                      {pickLocalized(p.title, lang)}
                    </p>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
                      {p.researcherName} · {p.publishedDate}
                    </p>
                  </div>

                  {isEditorOrAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleReviewPaper(p.id, 'approved')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
                      >
                        {isAr ? 'اعتماد ونشر' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewPaper(p.id, 'under_review')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#B68D40] text-[#8C6A2A] dark:text-[#E5C76B] cursor-pointer"
                      >
                        {isAr ? 'قيد التحكيم' : 'Under Review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewPaper(p.id, 'rejected')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-300 text-red-700 dark:text-red-300 cursor-pointer"
                      >
                        {isAr ? 'رفض' : 'Reject'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeletePaper(p.id)}
                          aria-label={`Delete paper ${p.id}`}
                          className="p-1.5 text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SUBTAB 4: READER COMMENTS MODERATION */}
      {activeSubTab === 'comments' && isEditorOrAdmin && (
        <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#B68D40]" />
            <h2 className="text-lg font-bold text-[#064E3B] dark:text-white">
              {isAr ? 'إدارة تعليقات القراء على الكتب' : 'Book Comments Moderation'} ({adminComments.length})
            </h2>
          </div>
          {adminComments.length === 0 ? (
            <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
              {isAr ? 'لا توجد تعليقات قراء حالياً.' : 'No book comments submitted yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {adminComments.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#FAF8F3] dark:bg-[#07130F] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#064E3B] dark:text-white">
                      {c.authorName} · <span className="font-mono-tabular text-[#78716C]">{c.bookId}</span> ·{' '}
                      <span className={c.status === 'published' ? 'text-emerald-700' : 'text-amber-600'}>
                        {c.status}
                      </span>
                    </p>
                    <p className="text-xs sm:text-sm text-[#1C1917] dark:text-[#F5F2EA]">{c.content}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleCommentStatus(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#E7E4DC] dark:border-emerald-800 cursor-pointer"
                    >
                      {c.status === 'published' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{c.status === 'published' ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Publish'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(c.id)}
                      aria-label={`Delete comment ${c.id}`}
                      className="p-1.5 text-red-700 dark:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUBTAB 5: ENCYCLOPEDIA KNOWLEDGE ENTRIES CRUD */}
      {activeSubTab === 'knowledge' && isPrivileged && (
        <div className="space-y-6">
          <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#064E3B] dark:text-[#F5F2EA]">
                {editingEntryId
                  ? `${isAr ? 'تعديل المصدر الموثق' : 'Edit Verified Entry'}: ${editingEntryId}`
                  : t.addSourceTitle}
              </h2>
              {editingEntryId && (
                <button
                  type="button"
                  onClick={resetSourceForm}
                  className="px-3 py-1 text-xs font-medium rounded-md border border-[#E7E4DC] dark:border-emerald-800 cursor-pointer"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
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
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] text-white hover:bg-[#047857] cursor-pointer"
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

          {isAdmin && (
            <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
              <h2 className="text-lg font-bold text-[#064E3B] dark:text-[#F5F2EA]">
                {isAr ? 'سجل المصادر العلمية' : 'Knowledge Entries Inventory'} ({entries.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#E7E4DC] dark:border-emerald-900/60 text-[#57534E] dark:text-[#D6D3CD]">
                      <th className="py-2 text-start">ID</th>
                      <th className="py-2 text-start">{isAr ? 'العنوان' : 'Title'}</th>
                      <th className="py-2 text-start">{isAr ? 'النوع' : 'Type'}</th>
                      <th className="py-2 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E4DC] dark:divide-emerald-950/80">
                    {entries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-2.5 font-mono-tabular text-[#78716C]">{entry.id}</td>
                        <td className="py-2.5 font-medium text-[#064E3B] dark:text-[#F5F2EA]">
                          {pickLocalized(entry.title, lang)}
                        </td>
                        <td className="py-2.5 text-[#57534E] dark:text-[#D6D3CD]">{entry.evidenceType}</td>
                        <td className="py-2.5 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(entry)}
                              aria-label={`Edit ${entry.id}`}
                              className="inline-flex items-center gap-1 text-[#064E3B] dark:text-[#6EE7B7] hover:underline cursor-pointer"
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
        </div>
      )}

      {/* SUBTAB 6: USER ROLE MANAGEMENT (4 ROLES RBAC) */}
      {activeSubTab === 'users' && isAdmin && (
        <section className="p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#B68D40]" />
            <h2 className="text-lg font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {t.usersTitle} ({users.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-[#E7E4DC] dark:border-emerald-900/60 text-[#57534E] dark:text-[#D6D3CD]">
                  <th className="py-2 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                  <th className="py-2 text-start">Email</th>
                  <th className="py-2 text-start">{isAr ? 'الصلاحية (RBAC)' : 'Role (RBAC)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E4DC] dark:divide-emerald-950/80">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 font-medium">{u.name}</td>
                    <td className="py-2.5 font-mono-tabular">{u.email}</td>
                    <td className="py-2.5">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role === 'user' ? 'reader' : u.role}
                        onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 rounded border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                      >
                        <option value="admin">{getRoleDisplayLabel('admin', lang)}</option>
                        <option value="editor">{getRoleDisplayLabel('editor', lang)}</option>
                        <option value="researcher">{getRoleDisplayLabel('researcher', lang)}</option>
                        <option value="reader">{getRoleDisplayLabel('reader', lang)}</option>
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
