import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Moon, Sun } from 'lucide-react';
import type {
  BookmarkItem,
  ChatHistoryItem,
  ComparativeTopic,
  EncyclopediaSection,
  KnowledgeEntry,
  OrchestratorResponse,
  PublicUser,
  SupportedLanguage,
  TimelineEvent,
} from './types/knowledge.ts';
import type { AppConfigState } from './types/eissa.ts';
import {
  SUPPORTED_LANGUAGES,
  UI_TRANSLATIONS,
  detectBrowserLanguage,
  isRtlLanguage,
} from './lib/i18n/translations.ts';
import { ENCYCLOPEDIA_SECTIONS } from './lib/knowledge/sections.ts';
import { KNOWLEDGE_ENTRIES } from './lib/knowledge/entries.ts';
import { TIMELINE_EVENTS } from './lib/knowledge/timeline.ts';
import { COMPARATIVE_TOPICS } from './lib/knowledge/comparative.ts';
import { auth } from './lib/firebase.ts';
import {
  fetchFirestoreAppConfig,
  signOutFirebase,
  syncFirebaseUserProfile,
} from './services/FirebaseService.ts';
import { HomeView } from './components/HomeView.tsx';
import { ChatView } from './components/ChatView.tsx';
import { EncyclopediaView } from './components/EncyclopediaView.tsx';
import { LibrariesView } from './components/LibrariesView.tsx';
import { ComparativeView } from './components/ComparativeView.tsx';
import { TimelineView } from './components/TimelineView.tsx';
import { ResearchView } from './components/ResearchView.tsx';
import { SavedHistoryView } from './components/SavedHistoryView.tsx';
import { SettingsAuthView } from './components/SettingsAuthView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { TickerBanner } from './components/TickerBanner.tsx';
import { DonationsSection } from './components/DonationsSection.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PromoVideoView } from './components/PromoVideoView.tsx';

type ActiveTab =
  | 'home'
  | 'chat'
  | 'story'
  | 'quran'
  | 'hadith'
  | 'paul'
  | 'comparative'
  | 'timeline'
  | 'research'
  | 'donate'
  | 'video'
  | 'saved'
  | 'settings'
  | 'admin';

const DEFAULT_APP_CONFIG: AppConfigState = {
  id: 'global',
  tickerTextAr: 'تعرّف على المسيح',
  tickerTextEn: 'Know the Messiah',
  tickerEnabled: true,
  geminiModel: 'gemini-4-hydrogen',
  thinkingLevel: 'LOW',
  updatedAt: new Date().toISOString(),
};

export default function App() {
  const [lang, setLang] = useState<SupportedLanguage>(() => {
    if (typeof window !== 'undefined') {
      return detectBrowserLanguage(window.navigator.language);
    }
    return 'ar';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [activeSectionSlug, setActiveSectionSlug] = useState<string>(
    ENCYCLOPEDIA_SECTIONS[0].slug
  );
  const [pendingChatQuery, setPendingChatQuery] = useState<string | undefined>(undefined);
  const [pendingResearchTopic, setPendingResearchTopic] = useState<string | undefined>(undefined);

  // Knowledge data loaded from API with deterministic local fallback
  const [sections, setSections] = useState<EncyclopediaSection[]>(ENCYCLOPEDIA_SECTIONS);
  const [entries, setEntries] = useState<KnowledgeEntry[]>(KNOWLEDGE_ENTRIES);
  const [timeline, setTimeline] = useState<TimelineEvent[]>(TIMELINE_EVENTS);
  const [comparative, setComparative] = useState<ComparativeTopic[]>(COMPARATIVE_TOPICS);

  // AppConfig & Allowed Models (Ticker Banner + Active Gemini Model)
  const [appConfig, setAppConfig] = useState<AppConfigState>(DEFAULT_APP_CONFIG);
  const [allowedModels, setAllowedModels] = useState<string[]>([
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
  ]);

  // In-memory auth session (local HMAC or Firebase Google ID token)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [chats, setChats] = useState<ChatHistoryItem[]>([]);
  const [guestBookmarkedIds, setGuestBookmarkedIds] = useState<Set<string>>(new Set());

  const t = UI_TRANSLATIONS[lang] || UI_TRANSLATIONS.ar;
  const isAr = lang === 'ar' || lang === 'ur';

  useEffect(() => {
    const dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const fetchKnowledge = useCallback(async () => {
    try {
      const res = await fetch('/api/knowledge');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.sections)) setSections(data.sections);
      if (Array.isArray(data.entries)) setEntries(data.entries);
      if (Array.isArray(data.timeline)) setTimeline(data.timeline);
      if (Array.isArray(data.comparative)) setComparative(data.comparative);
    } catch {
      // Keep bundled verified data if offline
    }
  }, []);

  const fetchAppConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/app-config');
      if (res.ok) {
        const data = (await res.json()) as {
          config?: AppConfigState;
          allowedModels?: string[];
        };
        if (data.config) setAppConfig(data.config);
        if (Array.isArray(data.allowedModels)) setAllowedModels(data.allowedModels);
      }
      const fsConfig = await fetchFirestoreAppConfig();
      if (fsConfig) setAppConfig(fsConfig);
    } catch {
      // keep default config
    }
  }, []);

  useEffect(() => {
    void fetchKnowledge();
    void fetchAppConfig();
  }, [fetchKnowledge, fetchAppConfig]);

  const fetchUserWorkspace = useCallback(async (token: string) => {
    try {
      const [bmRes, chRes] = await Promise.all([
        fetch('/api/user/bookmarks', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/user/chats', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (bmRes.ok) {
        const bmData = await bmRes.json();
        setBookmarks(Array.isArray(bmData.bookmarks) ? bmData.bookmarks : []);
      }
      if (chRes.ok) {
        const chData = await chRes.json();
        setChats(Array.isArray(chData.chats) ? chData.chats : []);
      }
    } catch {
      // ignore
    }
  }, []);

  // Listen to Firebase Auth state changes seamlessly
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const [idToken, profile] = await Promise.all([
          fbUser.getIdToken(),
          syncFirebaseUserProfile(fbUser),
        ]);
        setAuthToken(idToken);
        setCurrentUser(profile);
        void fetchUserWorkspace(idToken);
      } catch {
        // Ignore transient offline sync issues
      }
    });
    return () => unsub();
  }, [fetchUserWorkspace]);

  const handleAuthSuccess = (token: string, user: PublicUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    void fetchUserWorkspace(token);
  };

  const handleSignOut = async () => {
    try {
      if (auth.currentUser) {
        await signOutFirebase();
      }
    } catch {
      // ignore
    }
    setAuthToken(null);
    setCurrentUser(null);
    setBookmarks([]);
    setChats([]);
  };

  const bookmarkedIds = currentUser
    ? new Set(bookmarks.map((b) => b.entryId))
    : guestBookmarkedIds;

  const handleToggleBookmark = async (entryId: string) => {
    if (!authToken || !currentUser) {
      setGuestBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (next.has(entryId)) next.delete(entryId);
        else next.add(entryId);
        return next;
      });
      return;
    }

    const existing = bookmarks.find((b) => b.entryId === entryId);
    if (existing) {
      await fetch(`/api/user/bookmarks/${encodeURIComponent(existing.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      const res = await fetch('/api/user/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ entryId }),
      });
      if (res.ok) {
        const data = await res.json();
        setBookmarks((prev) => [data.bookmark as BookmarkItem, ...prev]);
      }
    }
  };

  const handleRemoveBookmark = async (bookmarkId: string) => {
    if (!authToken) return;
    await fetch(`/api/user/bookmarks/${encodeURIComponent(bookmarkId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    setBookmarks((prev) => prev.filter((b) => b.id !== bookmarkId));
  };

  const handleSaveChat = async (query: string, response: OrchestratorResponse) => {
    if (!authToken) return;
    const res = await fetch('/api/user/chats', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ query, language: response.detectedLanguage, response }),
    });
    if (res.ok) {
      const data = await res.json();
      setChats((prev) => [data.chat as ChatHistoryItem, ...prev]);
    }
  };

  const handleRemoveChat = async (chatId: string) => {
    if (!authToken) return;
    await fetch(`/api/user/chats/${encodeURIComponent(chatId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    setChats((prev) => prev.filter((c) => c.id !== chatId));
  };

  const handleQuickAsk = (query: string) => {
    setPendingChatQuery(query);
    setActiveTab('chat');
  };

  const handleOpenSection = (slug: string) => {
    setActiveSectionSlug(slug);
    setActiveTab('story');
  };

  const workspaceTabs: { id: ActiveTab; label: string }[] = [
    { id: 'home', label: t.navHome },
    { id: 'chat', label: t.navChat },
    { id: 'story', label: t.tabStory },
    { id: 'quran', label: t.tabQuranTafsir },
    { id: 'hadith', label: t.tabHadith },
    { id: 'paul', label: t.tabPaulHistory },
    { id: 'comparative', label: t.tabComparative },
    { id: 'timeline', label: t.tabTimeline },
    { id: 'research', label: t.tabResearch },
    { id: 'donate', label: isAr ? 'ساهم في التطوير' : 'Support' },
    { id: 'video', label: isAr ? 'فيديو تعريفي' : 'Promo Video' },
    { id: 'saved', label: t.tabSaved },
    { id: 'settings', label: t.tabSettings },
    { id: 'admin', label: t.tabAdmin },
  ];

  return (
    <div className="min-h-screen flex flex-col islamic-lattice-bg bg-[#FBFBF8] dark:bg-[#0A1322] text-[#0F1B2E] dark:text-[#F1F4FA]">
      <OfflineIndicator lang={lang} />

      {/* Smooth Moving Announcement Ticker Banner ("تعرّف على المسيح") */}
      <TickerBanner
        lang={lang}
        textAr={appConfig.tickerTextAr}
        textEn={appConfig.tickerTextEn}
        enabled={appConfig.tickerEnabled}
        onAction={() => setActiveTab('chat')}
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#243B61] eissa-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-lg font-bold tracking-tight text-[#0F294A] dark:text-[#E7C86B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brandTitle}
          </button>

          {/* Zone 2: 5 Concise Single-line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="hover:text-[#0F294A] dark:hover:text-[#E7C86B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="hover:text-[#0F294A] dark:hover:text-[#E7C86B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navChat}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('story')}
              className="hover:text-[#0F294A] dark:hover:text-[#E7C86B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navEncyclopedia}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('research')}
              className="hover:text-[#0F294A] dark:hover:text-[#E7C86B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navResearch}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('donate')}
              className="hover:text-[#B8860B] dark:hover:text-[#E7C86B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'ساهم' : 'Donate'}
            </button>
          </nav>

          {/* Zone 3: Primary CTA + Optional PWA Install */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F294A] hover:bg-[#143461] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ctaAskAi}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Sub-Navigation & Language/Theme Utility Toolbar */}
      <div className="border-b border-slate-200 dark:border-[#243B61] bg-[#F2F3F7] dark:bg-[#0D1A2D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
          <nav
            aria-label="Workspace Modules"
            className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto"
          >
            {workspaceTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#0F294A] text-[#0F294A] dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F294A] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="toolbar-lang-select" className="sr-only">
              {t.languageLabel}
            </label>
            <select
              id="toolbar-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value as SupportedLanguage)}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-[#2A426B] bg-white dark:bg-[#111E33] text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? t.darkMode : t.lightMode}
              className="p-1.5 rounded-md border border-slate-300 dark:border-[#2A426B] bg-white dark:bg-[#111E33] text-slate-700 dark:text-slate-200 hover:border-[#C9A227] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 md:py-10">
        {activeTab === 'home' && (
          <HomeView
            lang={lang}
            t={t}
            sections={sections}
            entries={entries}
            user={currentUser}
            onQuickAsk={handleQuickAsk}
            onOpenSection={handleOpenSection}
            onNavigateTab={(tab) => setActiveTab(tab as ActiveTab)}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}

        {activeTab === 'chat' && (
          <ChatView
            lang={lang}
            t={t}
            initialQuery={pendingChatQuery}
            onClearInitialQuery={() => setPendingChatQuery(undefined)}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
            onSaveChat={handleSaveChat}
            user={currentUser}
            isAuthenticated={Boolean(currentUser)}
            onOpenComparative={() => setActiveTab('comparative')}
            onOpenResearch={(topic) => {
              setPendingResearchTopic(topic);
              setActiveTab('research');
            }}
          />
        )}

        {activeTab === 'story' && (
          <EncyclopediaView
            lang={lang}
            t={t}
            sections={sections}
            entries={entries}
            activeSlug={activeSectionSlug}
            onSelectSlug={setActiveSectionSlug}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}

        {(activeTab === 'quran' || activeTab === 'hadith' || activeTab === 'paul') && (
          <LibrariesView
            lang={lang}
            t={t}
            sections={sections}
            entries={entries}
            mode={activeTab}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}

        {activeTab === 'comparative' && (
          <ComparativeView lang={lang} t={t} topics={comparative} />
        )}

        {activeTab === 'timeline' && (
          <TimelineView
            lang={lang}
            t={t}
            events={timeline}
            entries={entries}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}

        {activeTab === 'research' && (
          <ResearchView
            lang={lang}
            t={t}
            initialTopic={pendingResearchTopic}
            onClearInitialTopic={() => setPendingResearchTopic(undefined)}
          />
        )}

        {activeTab === 'donate' && <DonationsSection lang={lang} user={currentUser} />}

        {activeTab === 'video' && (
          <PromoVideoView
            lang={lang}
            theme={theme}
            onNavigateSupport={() => setActiveTab('donate')}
          />
        )}

        {activeTab === 'saved' && (
          <SavedHistoryView
            lang={lang}
            t={t}
            isAuthenticated={Boolean(currentUser)}
            bookmarks={bookmarks}
            chats={chats}
            entries={entries}
            onRemoveBookmark={(id) => void handleRemoveBookmark(id)}
            onRemoveChat={(id) => void handleRemoveChat(id)}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsAuthView
            lang={lang}
            t={t}
            onChangeLang={setLang}
            theme={theme}
            onToggleTheme={() => setTheme((p) => (p === 'light' ? 'dark' : 'light'))}
            user={currentUser}
            onAuthSuccess={handleAuthSuccess}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {activeTab === 'admin' && (
          <AdminView
            lang={lang}
            t={t}
            user={currentUser}
            token={authToken}
            sections={sections}
            entries={entries}
            appConfig={appConfig}
            allowedModels={allowedModels}
            onAppConfigUpdated={setAppConfig}
            onRefreshKnowledge={fetchKnowledge}
            onAuthSuccess={handleAuthSuccess}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}
      </main>

      {/* Mandatory Project Rights & Attribution Footer */}
      <footer className="border-t border-slate-200 dark:border-[#243B61] bg-white dark:bg-[#0D1A2D] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <p>{t.footerDisclaimer}</p>
          <p className="font-medium text-[#0F294A] dark:text-[#E7C86B] whitespace-nowrap">
            {t.footerCredit}
          </p>
        </div>
      </footer>
    </div>
  );
}
