import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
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
import type {
  AuthorProfile,
  LibraryBook,
  LibraryCategoryId,
  LibraryCategoryMeta,
  ResearchPaper,
} from './types/library.ts';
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
import {
  AUTHOR_PROFILES,
  CURATED_LIBRARY_BOOKS as LIBRARY_BOOKS,
  LIBRARY_CATEGORIES,
} from './lib/library/booksData.ts';
import { CURATED_RESEARCH_PAPERS as RESEARCH_PAPERS } from './lib/library/researchPapersData.ts';
import { applySeoMetadata } from './lib/seo/metadata.ts';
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
import { SavedHistoryView } from './components/SavedHistoryView.tsx';
import { SettingsAuthView } from './components/SettingsAuthView.tsx';
import { TickerBanner } from './components/TickerBanner.tsx';
import { DonationsSection } from './components/DonationsSection.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

const IslamicLibraryView = lazy(() =>
  import('./components/IslamicLibraryView.tsx').then((m) => ({ default: m.IslamicLibraryView }))
);
const BookDetailView = lazy(() =>
  import('./components/BookDetailView.tsx').then((m) => ({ default: m.BookDetailView }))
);
const BookReaderView = lazy(() =>
  import('./components/BookReaderView.tsx').then((m) => ({ default: m.BookReaderView }))
);
const ComparativeView = lazy(() =>
  import('./components/ComparativeView.tsx').then((m) => ({ default: m.ComparativeView }))
);
const TimelineView = lazy(() =>
  import('./components/TimelineView.tsx').then((m) => ({ default: m.TimelineView }))
);
const ResearchView = lazy(() =>
  import('./components/ResearchView.tsx').then((m) => ({ default: m.ResearchView }))
);
const AdminView = lazy(() =>
  import('./components/AdminView.tsx').then((m) => ({ default: m.AdminView }))
);
const PromoVideoView = lazy(() =>
  import('./components/PromoVideoView.tsx').then((m) => ({ default: m.PromoVideoView }))
);

type ActiveTab =
  | 'home'
  | 'library'
  | 'book'
  | 'reader'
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
  tickerTextAr: 'تعرّف على المسيح عليه السلام · الموسوعة الإسلامية الرقمية ومكتبة التراث',
  tickerTextEn: 'Know the Messiah (AS) · Islamic Digital Encyclopedia & Heritage Library',
  tickerEnabled: true,
  geminiModel: 'gemini-4-hydrogen',
  thinkingLevel: 'LOW',
  updatedAt: new Date().toISOString(),
};

function parseHashRoute(hashStr: string): {
  tab: ActiveTab;
  bookSlug?: string;
  page?: number;
} | null {
  const clean = hashStr.replace(/^#/, '').trim();
  if (!clean) return null;
  const [pathPart, queryPart] = clean.split('?');
  const params = new URLSearchParams(queryPart || '');
  const pageParam = Number(params.get('page') || '1');
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  if (pathPart.startsWith('book/')) {
    return { tab: 'book', bookSlug: decodeURIComponent(pathPart.slice(5)) };
  }
  if (pathPart.startsWith('reader/')) {
    return { tab: 'reader', bookSlug: decodeURIComponent(pathPart.slice(7)), page };
  }
  const simpleTabs: ActiveTab[] = [
    'home',
    'library',
    'chat',
    'story',
    'quran',
    'hadith',
    'paul',
    'comparative',
    'timeline',
    'research',
    'donate',
    'video',
    'saved',
    'settings',
    'admin',
  ];
  if (simpleTabs.includes(pathPart as ActiveTab)) {
    return { tab: pathPart as ActiveTab };
  }
  return null;
}

export default function App() {
  const [lang, setLang] = useState<SupportedLanguage>(() => {
    if (typeof window !== 'undefined') {
      return detectBrowserLanguage(window.navigator.language);
    }
    return 'ar';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed) return parsed.tab;
    }
    return 'home';
  });
  const [activeSectionSlug, setActiveSectionSlug] = useState<string>(
    ENCYCLOPEDIA_SECTIONS[0].slug
  );
  const [selectedLibraryCat, setSelectedLibraryCat] = useState<LibraryCategoryId | 'ALL'>('ALL');
  const [activeBookSlug, setActiveBookSlug] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed?.bookSlug) return parsed.bookSlug;
    }
    return LIBRARY_BOOKS[0].slug;
  });
  const [activeReaderPage, setActiveReaderPage] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed?.page) return parsed.page;
    }
    return 1;
  });

  const [pendingChatQuery, setPendingChatQuery] = useState<string | undefined>(undefined);
  const [pendingResearchTopic, setPendingResearchTopic] = useState<string | undefined>(undefined);

  // Encyclopedia Knowledge data loaded from API with deterministic local fallback
  const [sections, setSections] = useState<EncyclopediaSection[]>(ENCYCLOPEDIA_SECTIONS);
  const [entries, setEntries] = useState<KnowledgeEntry[]>(KNOWLEDGE_ENTRIES);
  const [timeline, setTimeline] = useState<TimelineEvent[]>(TIMELINE_EVENTS);
  const [comparative, setComparative] = useState<ComparativeTopic[]>(COMPARATIVE_TOPICS);

  // Islamic Library & Academic Research Center data
  const [categories, setCategories] = useState<LibraryCategoryMeta[]>(LIBRARY_CATEGORIES);
  const [books, setBooks] = useState<LibraryBook[]>(LIBRARY_BOOKS);
  const [authors, setAuthors] = useState<AuthorProfile[]>(AUTHOR_PROFILES);
  const [papers, setPapers] = useState<ResearchPaper[]>(RESEARCH_PAPERS);

  // AppConfig & Allowed Models
  const [appConfig, setAppConfig] = useState<AppConfigState>(DEFAULT_APP_CONFIG);
  const [allowedModels, setAllowedModels] = useState<string[]>([
    'gemini-4-hydrogen',
    'gemini-3.1-flash-lite',
  ]);

  // In-memory auth session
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

  // Sync route SEO metadata on view change (Book & Paper views apply richer JSON-LD directly)
  useEffect(() => {
    if (activeTab === 'book' || activeTab === 'reader') return;
    const baseTitle = isAr
      ? 'موقع المسيح عليه السلام — الموسوعة الإسلامية ومكتبة التراث'
      : 'Al-Masih (AS) Website — Islamic Encyclopedia & Heritage Library';
    const tabNames: Partial<Record<ActiveTab, string>> = {
      home: baseTitle,
      library: `${isAr ? 'المكتبة الإسلامية' : 'Islamic Library'} | ${baseTitle}`,
      chat: `${isAr ? 'عيسى AI' : 'Eissa AI'} | ${baseTitle}`,
      research: `${isAr ? 'مركز البحوث' : 'Research Center'} | ${baseTitle}`,
      story: `${t.tabStory} | ${baseTitle}`,
    };
    applySeoMetadata({
      title: tabNames[activeTab] || baseTitle,
      description: t.heroLead,
      lang,
    });
  }, [activeTab, isAr, lang, t.heroLead, t.tabStory]);

  // Listen to browser hashchange for back/forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      if (!parsed) return;
      setActiveTab(parsed.tab);
      if (parsed.bookSlug) setActiveBookSlug(parsed.bookSlug);
      if (parsed.page) setActiveReaderPage(parsed.page);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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

  const fetchLibraryOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/library/overview');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.books)) setBooks(data.books);
      if (Array.isArray(data.authors)) setAuthors(data.authors);
      if (Array.isArray(data.latestResearch)) setPapers(data.latestResearch);
    } catch {
      // Keep bundled heritage data if offline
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
    void fetchLibraryOverview();
    void fetchAppConfig();
  }, [fetchKnowledge, fetchLibraryOverview, fetchAppConfig]);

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

  const navigateTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = `#${tab}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenBook = (slug: string) => {
    setActiveBookSlug(slug);
    setActiveTab('book');
    if (typeof window !== 'undefined') {
      window.location.hash = `#book/${encodeURIComponent(slug)}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenReader = (slug: string, page = 1) => {
    setActiveBookSlug(slug);
    setActiveReaderPage(page);
    setActiveTab('reader');
    if (typeof window !== 'undefined') {
      window.location.hash = `#reader/${encodeURIComponent(slug)}?page=${page}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenLibraryCategory = (cat: LibraryCategoryId) => {
    setSelectedLibraryCat(cat);
    navigateTab('library');
  };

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
    navigateTab('chat');
  };

  const handleOpenSection = (slug: string) => {
    setActiveSectionSlug(slug);
    navigateTab('story');
  };

  const workspaceTabs: { id: ActiveTab; label: string }[] = [
    { id: 'home', label: t.navHome },
    { id: 'library', label: isAr ? 'المكتبة الإسلامية' : 'Islamic Library' },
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

  const lazyFallback = (
    <div className="p-10 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] text-center text-sm text-[#57534E] dark:text-[#D6D3CD]">
      {isAr ? 'جاري تحميل القسم العلمي...' : 'Loading scholarly module...'}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col islamic-lattice-bg bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA]">
      <OfflineIndicator lang={lang} />

      {/* Smooth Moving Announcement Ticker Banner */}
      <TickerBanner
        lang={lang}
        textAr={appConfig.tickerTextAr}
        textEn={appConfig.tickerTextEn}
        enabled={appConfig.tickerEnabled}
        onAction={() => navigateTab('chat')}
      />

      {/* Strict 3-Zone Emerald & Gold Header Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E7E4DC] dark:border-emerald-900/60 eissa-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="font-display-editorial text-lg sm:text-xl font-bold tracking-tight text-[#064E3B] dark:text-[#E5C76B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brandTitle}
          </button>

          {/* Zone 2: 5 Concise Single-line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E] dark:text-[#D6D3CD]"
          >
            <button
              type="button"
              onClick={() => navigateTab('home')}
              className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('library')}
              className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'المكتبة الإسلامية' : 'Islamic Library'}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('story')}
              className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navEncyclopedia}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('research')}
              className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navResearch}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('donate')}
              className="hover:text-[#B68D40] dark:hover:text-[#E5C76B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAr ? 'ساهم' : 'Donate'}
            </button>
          </nav>

          {/* Zone 3: Primary Emerald CTA + Optional PWA Install */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />
            <button
              type="button"
              onClick={() => navigateTab('chat')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ctaAskAi}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Sub-Navigation & Language/Theme Utility Toolbar */}
      <div className="border-b border-[#E7E4DC] dark:border-emerald-900/60 bg-[#F1EFE9] dark:bg-[#0A1712]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
          <nav
            aria-label="Workspace Modules"
            className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto"
          >
            {workspaceTabs.map((tab) => {
              const active =
                activeTab === tab.id ||
                (tab.id === 'library' && (activeTab === 'book' || activeTab === 'reader'));
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTab(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#064E3B] text-[#064E3B] dark:text-white shadow-sm'
                      : 'text-[#57534E] dark:text-[#D6D3CD] hover:text-[#064E3B] dark:hover:text-white'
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
              className="px-2.5 py-1.5 text-xs rounded-md border border-[#D8D3C7] dark:border-emerald-800 bg-white dark:bg-[#0D1D17] text-[#1C1917] dark:text-[#F5F2EA] cursor-pointer"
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
              className="p-1.5 rounded-md border border-[#D8D3C7] dark:border-emerald-800 bg-white dark:bg-[#0D1D17] text-[#064E3B] dark:text-[#E5C76B] hover:border-[#B68D40] cursor-pointer"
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
            books={books}
            categories={categories}
            papers={papers}
            user={currentUser}
            onQuickAsk={handleQuickAsk}
            onOpenSection={handleOpenSection}
            onNavigateTab={(tab) => navigateTab(tab as ActiveTab)}
            onOpenBook={handleOpenBook}
            onOpenReader={handleOpenReader}
            onOpenLibraryCategory={handleOpenLibraryCategory}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
          />
        )}

        {activeTab === 'library' && (
          <Suspense fallback={lazyFallback}>
            <IslamicLibraryView
              key={selectedLibraryCat}
              lang={lang}
              categories={categories}
              books={books}
              initialCategory={selectedLibraryCat}
              onOpenBook={handleOpenBook}
              onOpenReader={handleOpenReader}
            />
          </Suspense>
        )}

        {activeTab === 'book' && (
          <Suspense fallback={lazyFallback}>
            <BookDetailView
              lang={lang}
              bookSlug={activeBookSlug}
              books={books}
              authors={authors}
              user={currentUser}
              token={authToken}
              onBackToLibrary={() => navigateTab('library')}
              onOpenReader={handleOpenReader}
              onAskAiAboutBook={(prompt) => {
                setPendingChatQuery(prompt);
                navigateTab('chat');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'reader' && (
          <Suspense fallback={lazyFallback}>
            <BookReaderView
              lang={lang}
              bookSlug={activeBookSlug}
              initialPage={activeReaderPage}
              books={books}
              user={currentUser}
              token={authToken}
              onBackToBook={handleOpenBook}
              onAskAiAboutPage={(prompt) => {
                setPendingChatQuery(prompt);
                navigateTab('chat');
              }}
            />
          </Suspense>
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
            onOpenComparative={() => navigateTab('comparative')}
            onOpenResearch={(topic) => {
              setPendingResearchTopic(topic);
              navigateTab('research');
            }}
            onOpenReader={handleOpenReader}
            onOpenBook={handleOpenBook}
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
          <Suspense fallback={lazyFallback}>
            <ComparativeView lang={lang} t={t} topics={comparative} />
          </Suspense>
        )}

        {activeTab === 'timeline' && (
          <Suspense fallback={lazyFallback}>
            <TimelineView
              lang={lang}
              t={t}
              events={timeline}
              entries={entries}
              bookmarkedIds={bookmarkedIds}
              onToggleBookmark={(id) => void handleToggleBookmark(id)}
            />
          </Suspense>
        )}

        {activeTab === 'research' && (
          <Suspense fallback={lazyFallback}>
            <ResearchView
              lang={lang}
              t={t}
              initialTopic={pendingResearchTopic}
              onClearInitialTopic={() => setPendingResearchTopic(undefined)}
              papers={papers}
              categories={categories}
              user={currentUser}
              token={authToken}
              onRefreshLibrary={fetchLibraryOverview}
              onGoToSettings={() => navigateTab('settings')}
            />
          </Suspense>
        )}

        {activeTab === 'donate' && <DonationsSection lang={lang} user={currentUser} />}

        {activeTab === 'video' && (
          <Suspense fallback={lazyFallback}>
            <PromoVideoView
              lang={lang}
              theme={theme}
              onNavigateSupport={() => navigateTab('donate')}
            />
          </Suspense>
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
            onGoToSettings={() => navigateTab('settings')}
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
          <Suspense fallback={lazyFallback}>
            <AdminView
              lang={lang}
              t={t}
              user={currentUser}
              token={authToken}
              sections={sections}
              entries={entries}
              books={books}
              authors={authors}
              papers={papers}
              categories={categories}
              appConfig={appConfig}
              allowedModels={allowedModels}
              onAppConfigUpdated={setAppConfig}
              onRefreshKnowledge={fetchKnowledge}
              onRefreshLibrary={fetchLibraryOverview}
              onAuthSuccess={handleAuthSuccess}
              onGoToSettings={() => navigateTab('settings')}
            />
          </Suspense>
        )}
      </main>

      {/* Multi-Column Institutional Footer ("تذييل احترافي متعدد الأعمدة") */}
      <footer className="border-t border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          {/* Column 1: Brand & Epistemological Mandate */}
          <div className="space-y-2.5">
            <h2 className="font-display-editorial text-base font-bold text-[#064E3B] dark:text-[#E5C76B]">
              {t.brandTitle}
            </h2>
            <p className="text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
              {t.footerDisclaimer}
            </p>
          </div>

          {/* Column 2: Islamic Library A-G */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr ? 'أقسام المكتبة الإسلامية' : 'Islamic Library Categories'}
            </h3>
            <ul className="space-y-1.5 text-[#57534E] dark:text-[#D6D3CD]">
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLibraryCategory('A')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'أ · كتب علماء الإسلام في الرد على النصارى' : 'A · Classical Islamic Scholars'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLibraryCategory('B')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'ب · مقارنة الأديان' : 'B · Comparative Religion'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLibraryCategory('C')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'ج · العقيدة الإسلامية في عيسى' : 'C · Islamic Creed'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLibraryCategory('D')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'د · دراسات الأناجيل والمخطوطات' : 'D · Gospel & Textual Studies'}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Encyclopedia & Research */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr ? 'الموسوعة والبحوث والذكاء' : 'Encyclopedia & Eissa AI'}
            </h3>
            <ul className="space-y-1.5 text-[#57534E] dark:text-[#D6D3CD]">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTab('story')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'الأقسام العلمية الاثنا عشر' : '12 Encyclopedia Modules'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTab('research')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'مركز البحوث والأوراق المحكمة' : 'Academic Research Center'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTab('chat')}
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B] cursor-pointer"
                >
                  {isAr ? 'مساعد عيسى AI الموثق' : 'Eissa AI RAG Assistant'}
                </button>
              </li>
              <li>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#064E3B] dark:hover:text-[#E5C76B]"
                >
                  {isAr ? 'خريطة الموقع (Sitemap XML)' : 'Sitemap XML'}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Support, Attribution & Project Rights */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-[#064E3B] dark:text-[#F5F2EA]">
              {isAr ? 'المساهمة والاعتماد' : 'Support & Attribution'}
            </h3>
            <p className="text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
              {isAr
                ? 'بنك الخرطوم · رقم الحساب: 2813955 — مساهمة طوعية في تطوير المنصة العلمية.'
                : 'Bank of Khartoum · Account: 2813955 — Voluntary Knowledge Support.'}
            </p>
            <p className="font-semibold text-[#064E3B] dark:text-[#E5C76B] leading-relaxed">
              {t.footerCredit}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
