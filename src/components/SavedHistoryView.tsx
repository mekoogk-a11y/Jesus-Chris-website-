import { Trash2 } from 'lucide-react';
import type {
  BookmarkItem,
  ChatHistoryItem,
  KnowledgeEntry,
  SupportedLanguage,
} from '../types/knowledge.ts';
import type { UiDictionary } from '../lib/i18n/translations.ts';
import { EvidenceCard } from './EvidenceCard.tsx';

interface SavedHistoryViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  isAuthenticated: boolean;
  bookmarks: BookmarkItem[];
  chats: ChatHistoryItem[];
  entries: KnowledgeEntry[];
  onRemoveBookmark: (bookmarkId: string) => void;
  onRemoveChat: (chatId: string) => void;
  onGoToSettings: () => void;
}

export function SavedHistoryView({
  lang,
  t,
  isAuthenticated,
  bookmarks,
  chats,
  entries,
  onRemoveBookmark,
  onRemoveChat,
  onGoToSettings,
}: SavedHistoryViewProps) {
  if (!isAuthenticated) {
    return (
      <div className="p-8 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] text-center max-w-xl mx-auto">
        <h1 className="font-display-editorial text-2xl font-bold text-stone-900 dark:text-stone-50">
          {t.tabSaved}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          {lang === 'ar'
            ? 'سجّل الدخول لحفظ الشواهد الموثقة وسجل محادثاتك البحثية عبر الخادم.'
            : 'Sign in to persist your bookmarked citations and research chat history securely on the server.'}
        </p>
        <button
          type="button"
          onClick={onGoToSettings}
          className="mt-5 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] text-white hover:bg-[#053F30] cursor-pointer"
        >
          {t.signInTitle}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h1 className="font-display-editorial text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-50">
          {t.tabSaved}
        </h1>

        <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
          {lang === 'ar' ? 'المفضلة المحفوظة' : 'Saved Citations'} ({bookmarks.length})
        </h2>

        {bookmarks.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {lang === 'ar' ? 'لا توجد شواهد محفوظة بعد.' : 'No bookmarked sources yet.'}
          </p>
        ) : (
          <div className="space-y-4">
            {bookmarks.map((bm) => {
              const entry = entries.find((e) => e.id === bm.entryId);
              if (!entry) return null;
              return (
                <div key={bm.id} className="space-y-2">
                  <EvidenceCard entry={entry} lang={lang} t={t} isBookmarked />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm.id)}
                      className="inline-flex items-center gap-1.5 text-xs text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'إزالة من المفضلة' : 'Remove bookmark'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4 border-t border-stone-200 dark:border-emerald-900/60 pt-6">
        <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
          {lang === 'ar' ? 'سجل المحادثات البحثية' : 'Saved Research Inquiries'} ({chats.length})
        </h2>

        {chats.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {lang === 'ar' ? 'لا توجد محادثات محفوظة بعد.' : 'No saved inquiries yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {chats.map((chat) => (
              <div
                key={chat.id}
                className="p-5 rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0E1A15] space-y-2"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                      {chat.createdAt.slice(0, 10)} · {chat.language.toUpperCase()}
                    </p>
                    <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 mt-1">
                      {chat.query}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveChat(chat.id)}
                    aria-label={`Delete chat: ${chat.query}`}
                    className="p-2 text-stone-500 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-stone-700 dark:text-stone-300 whitespace-pre-line">
                  {chat.response.answer}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
