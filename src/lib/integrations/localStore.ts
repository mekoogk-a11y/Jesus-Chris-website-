import fs from 'fs';
import path from 'path';
import type {
  BookmarkItem,
  ChatHistoryItem,
  KnowledgeEntry,
  UserRole,
} from '../../types/knowledge.ts';
import type {
  AppConfigState,
  DonationRecord,
  FeedbackRecord,
} from '../../types/eissa.ts';
import type {
  AuthorProfile,
  BookComment,
  LibraryBook,
  ReaderState,
  ResearchPaper,
  ResearchReviewStatus,
} from '../../types/library.ts';
import { KNOWLEDGE_ENTRIES } from '../knowledge/entries.ts';
import { CHRISTIANITY_CONTEXT_ENTRIES } from '../knowledge/christianityEntries.ts';
import { AUTHOR_PROFILES, CURATED_LIBRARY_BOOKS } from '../library/booksData.ts';
import { CURATED_RESEARCH_PAPERS } from '../library/researchPapersData.ts';
import { getPostgresPool } from './postgres.ts';

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

interface StoreData {
  customEntries: KnowledgeEntry[];
  deletedEntryIds: string[];
  customBooks: LibraryBook[];
  deletedBookIds: string[];
  customAuthors: AuthorProfile[];
  bookReadCounts: Record<string, number>;
  customPapers: ResearchPaper[];
  deletedPaperIds: string[];
  bookComments: BookComment[];
  readerStates: Record<string, ReaderState>;
  users: StoredUserRecord[];
  bookmarks: BookmarkItem[];
  chats: ChatHistoryItem[];
  feedbacks: FeedbackRecord[];
  donations: DonationRecord[];
  appConfig: AppConfigState;
}

const DEFAULT_APP_CONFIG: AppConfigState = {
  id: 'global',
  tickerTextAr: 'تعرّف على المسيح — موقع المسيح عليه السلام للمصادر الموثقة والدراسة التاريخية والكتابية',
  tickerTextEn: 'Know the Messiah — Al-Masih (AS) Website Verified Biblical, Historical & Theological Knowledge',
  tickerEnabled: true,
  geminiModel: 'gemini-4-hydrogen',
  thinkingLevel: 'LOW',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_DATA: StoreData = {
  customEntries: [],
  deletedEntryIds: [],
  customBooks: [],
  deletedBookIds: [],
  customAuthors: [],
  bookReadCounts: {},
  customPapers: [],
  deletedPaperIds: [],
  bookComments: [],
  readerStates: {},
  users: [],
  bookmarks: [],
  chats: [],
  feedbacks: [],
  donations: [],
  appConfig: DEFAULT_APP_CONFIG,
};

function resolveStoreFilePath(): string {
  const localDir = path.resolve(process.cwd(), '.data');
  try {
    fs.mkdirSync(localDir, { recursive: true });
    return path.join(localDir, 'isa-knowledge-store.json');
  } catch {
    return path.join('/tmp', 'isa-knowledge-store.json');
  }
}

let memoryCache: StoreData | null = null;

function readStore(): StoreData {
  if (memoryCache) return memoryCache;
  const filePath = resolveStoreFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<StoreData>;
      memoryCache = {
        customEntries: Array.isArray(parsed.customEntries) ? parsed.customEntries : [],
        deletedEntryIds: Array.isArray(parsed.deletedEntryIds) ? parsed.deletedEntryIds : [],
        customBooks: Array.isArray(parsed.customBooks) ? parsed.customBooks : [],
        deletedBookIds: Array.isArray(parsed.deletedBookIds) ? parsed.deletedBookIds : [],
        customAuthors: Array.isArray(parsed.customAuthors) ? parsed.customAuthors : [],
        bookReadCounts:
          parsed.bookReadCounts && typeof parsed.bookReadCounts === 'object'
            ? parsed.bookReadCounts
            : {},
        customPapers: Array.isArray(parsed.customPapers) ? parsed.customPapers : [],
        deletedPaperIds: Array.isArray(parsed.deletedPaperIds) ? parsed.deletedPaperIds : [],
        bookComments: Array.isArray(parsed.bookComments) ? parsed.bookComments : [],
        readerStates:
          parsed.readerStates && typeof parsed.readerStates === 'object'
            ? parsed.readerStates
            : {},
        users: Array.isArray(parsed.users) ? parsed.users : [],
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        chats: Array.isArray(parsed.chats) ? parsed.chats : [],
        feedbacks: Array.isArray(parsed.feedbacks) ? parsed.feedbacks : [],
        donations: Array.isArray(parsed.donations) ? parsed.donations : [],
        appConfig: parsed.appConfig ? { ...DEFAULT_APP_CONFIG, ...parsed.appConfig } : DEFAULT_APP_CONFIG,
      };
      return memoryCache;
    }
  } catch {
    // Fall back to default store
  }
  memoryCache = structuredClone(DEFAULT_DATA);
  return memoryCache;
}

function writeStore(data: StoreData): void {
  memoryCache = data;
  const filePath = resolveStoreFilePath();
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Keep in-memory state if read-only filesystem
  }
}

export async function getAllKnowledgeEntries(): Promise<KnowledgeEntry[]> {
  const store = readStore();
  const deletedSet = new Set(store.deletedEntryIds);
  const byId = new Map<string, KnowledgeEntry>();

  for (const base of [...KNOWLEDGE_ENTRIES, ...CHRISTIANITY_CONTEXT_ENTRIES]) {
    if (!deletedSet.has(base.id)) {
      byId.set(base.id, base);
    }
  }
  for (const custom of store.customEntries) {
    if (!deletedSet.has(custom.id)) {
      byId.set(custom.id, custom);
    }
  }

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query<{ id: string; payload: KnowledgeEntry }>(
        'SELECT id, payload FROM isa_knowledge_entries ORDER BY updated_at DESC'
      );
      for (const row of res.rows) {
        if (!deletedSet.has(row.id)) {
          byId.set(row.id, row.payload);
        }
      }
    } catch {
      // Fallback safely to curated + local store if DB table not yet initialized
    }
  }

  return Array.from(byId.values());
}

export async function upsertKnowledgeEntry(entry: KnowledgeEntry): Promise<KnowledgeEntry> {
  const store = readStore();
  const filteredDeleted = store.deletedEntryIds.filter((id) => id !== entry.id);
  const existingIdx = store.customEntries.findIndex((e) => e.id === entry.id);
  const nextCustom = [...store.customEntries];
  if (existingIdx >= 0) {
    nextCustom[existingIdx] = entry;
  } else {
    nextCustom.unshift(entry);
  }
  writeStore({ ...store, deletedEntryIds: filteredDeleted, customEntries: nextCustom });

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      await pgPool.query(
        `INSERT INTO isa_knowledge_entries (id, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        [entry.id, JSON.stringify(entry)]
      );
    } catch {
      // Non-fatal if PG schema hasn't been migrated
    }
  }

  return entry;
}

export async function deleteKnowledgeEntry(id: string): Promise<boolean> {
  const store = readStore();
  const nextCustom = store.customEntries.filter((e) => e.id !== id);
  const nextDeleted = Array.from(new Set([...store.deletedEntryIds, id]));
  writeStore({ ...store, customEntries: nextCustom, deletedEntryIds: nextDeleted });

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      await pgPool.query('DELETE FROM isa_knowledge_entries WHERE id = $1', [id]);
    } catch {
      // ignore
    }
  }
  return true;
}

// =========================================================================
// ISLAMIC HERITAGE LIBRARY & AUTHORS CRUD
// =========================================================================
export async function getAllLibraryBooks(): Promise<LibraryBook[]> {
  const store = readStore();
  const deletedSet = new Set(store.deletedBookIds);
  const byId = new Map<string, LibraryBook>();

  for (const base of CURATED_LIBRARY_BOOKS) {
    if (!deletedSet.has(base.id)) {
      const extraReads = store.bookReadCounts[base.id] ?? 0;
      byId.set(base.id, { ...base, readCount: base.readCount + extraReads });
    }
  }
  for (const custom of store.customBooks) {
    if (!deletedSet.has(custom.id)) {
      const extraReads = store.bookReadCounts[custom.id] ?? 0;
      byId.set(custom.id, { ...custom, readCount: custom.readCount + extraReads });
    }
  }

  return Array.from(byId.values());
}

export async function upsertLibraryBook(book: LibraryBook): Promise<LibraryBook> {
  const store = readStore();
  const filteredDeleted = store.deletedBookIds.filter((id) => id !== book.id);
  const existingIdx = store.customBooks.findIndex((b) => b.id === book.id);
  const nextCustom = [...store.customBooks];
  if (existingIdx >= 0) {
    nextCustom[existingIdx] = book;
  } else {
    nextCustom.unshift(book);
  }
  writeStore({ ...store, deletedBookIds: filteredDeleted, customBooks: nextCustom });
  return book;
}

export async function deleteLibraryBook(id: string): Promise<boolean> {
  const store = readStore();
  const nextCustom = store.customBooks.filter((b) => b.id !== id);
  const nextDeleted = Array.from(new Set([...store.deletedBookIds, id]));
  writeStore({ ...store, customBooks: nextCustom, deletedBookIds: nextDeleted });
  return true;
}

export async function incrementBookReadCount(bookId: string): Promise<number> {
  const store = readStore();
  const nextCount = (store.bookReadCounts[bookId] ?? 0) + 1;
  writeStore({
    ...store,
    bookReadCounts: { ...store.bookReadCounts, [bookId]: nextCount },
  });
  return nextCount;
}

export async function getAllAuthorProfiles(): Promise<AuthorProfile[]> {
  const store = readStore();
  const byId = new Map<string, AuthorProfile>();
  for (const a of AUTHOR_PROFILES) byId.set(a.id, a);
  for (const a of store.customAuthors) byId.set(a.id, a);
  return Array.from(byId.values());
}

export async function upsertAuthorProfile(author: AuthorProfile): Promise<AuthorProfile> {
  const store = readStore();
  const idx = store.customAuthors.findIndex((a) => a.id === author.id);
  const next = [...store.customAuthors];
  if (idx >= 0) next[idx] = author;
  else next.unshift(author);
  writeStore({ ...store, customAuthors: next });
  return author;
}

// =========================================================================
// ACADEMIC RESEARCH CENTER & PEER REVIEW CRUD
// =========================================================================
export async function getAllResearchPapers(): Promise<ResearchPaper[]> {
  const store = readStore();
  const deletedSet = new Set(store.deletedPaperIds);
  const byId = new Map<string, ResearchPaper>();
  for (const base of CURATED_RESEARCH_PAPERS) {
    if (!deletedSet.has(base.id)) byId.set(base.id, base);
  }
  for (const custom of store.customPapers) {
    if (!deletedSet.has(custom.id)) byId.set(custom.id, custom);
  }
  return Array.from(byId.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function upsertResearchPaper(paper: ResearchPaper): Promise<ResearchPaper> {
  const store = readStore();
  const filteredDeleted = store.deletedPaperIds.filter((id) => id !== paper.id);
  const idx = store.customPapers.findIndex((p) => p.id === paper.id);
  const next = [...store.customPapers];
  if (idx >= 0) next[idx] = paper;
  else next.unshift(paper);
  writeStore({ ...store, deletedPaperIds: filteredDeleted, customPapers: next });
  return paper;
}

export async function updateResearchPaperReview(
  paperId: string,
  update: {
    reviewStatus: ResearchReviewStatus;
    reviewerNotes?: string;
    reviewedBy: string;
  }
): Promise<ResearchPaper | null> {
  const all = await getAllResearchPapers();
  const existing = all.find((p) => p.id === paperId);
  if (!existing) return null;

  const updated: ResearchPaper = {
    ...existing,
    reviewStatus: update.reviewStatus,
    reviewerNotes: update.reviewerNotes,
    reviewedBy: update.reviewedBy,
    epistemologyTier: update.reviewStatus === 'approved' ? 'modern_studies' : 'unrefereed_research',
    updatedAt: new Date().toISOString(),
  };
  return upsertResearchPaper(updated);
}

export async function deleteResearchPaper(paperId: string): Promise<boolean> {
  const store = readStore();
  const nextCustom = store.customPapers.filter((p) => p.id !== paperId);
  const nextDeleted = Array.from(new Set([...store.deletedPaperIds, paperId]));
  writeStore({ ...store, customPapers: nextCustom, deletedPaperIds: nextDeleted });
  return true;
}

// =========================================================================
// READER STATE (BOOKMARKS, NOTES, LAST PAGE) & BOOK COMMENTS
// =========================================================================
export async function getReaderState(userId: string, bookId: string): Promise<ReaderState | null> {
  const key = `${userId}:${bookId}`;
  return readStore().readerStates[key] || null;
}

export async function saveReaderState(userId: string, state: ReaderState): Promise<ReaderState> {
  const store = readStore();
  const key = `${userId}:${state.bookId}`;
  const cleanState: ReaderState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  writeStore({
    ...store,
    readerStates: { ...store.readerStates, [key]: cleanState },
  });
  return cleanState;
}

export async function getBookComments(bookId?: string): Promise<BookComment[]> {
  const all = readStore().bookComments;
  if (!bookId) return all;
  return all.filter((c) => c.bookId === bookId);
}

export async function addBookComment(comment: BookComment): Promise<BookComment> {
  const store = readStore();
  writeStore({
    ...store,
    bookComments: [comment, ...store.bookComments].slice(0, 500),
  });
  return comment;
}

export async function updateBookCommentStatus(
  commentId: string,
  status: 'published' | 'hidden'
): Promise<BookComment | null> {
  const store = readStore();
  let updated: BookComment | null = null;
  const next = store.bookComments.map((c) => {
    if (c.id === commentId) {
      updated = { ...c, status };
      return updated;
    }
    return c;
  });
  if (updated) {
    writeStore({ ...store, bookComments: next });
  }
  return updated;
}

export async function deleteBookComment(commentId: string): Promise<boolean> {
  const store = readStore();
  const next = store.bookComments.filter((c) => c.id !== commentId);
  writeStore({ ...store, bookComments: next });
  return next.length !== store.bookComments.length;
}

// =========================================================================
// USERS & RBAC
// =========================================================================
export async function getUsersList(): Promise<StoredUserRecord[]> {
  const store = readStore();
  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: UserRole;
        created_at: Date | string;
      }>('SELECT id, name, email, password_hash, role, created_at FROM isa_users ORDER BY created_at ASC');
      const byEmail = new Map<string, StoredUserRecord>();
      for (const u of store.users) byEmail.set(u.email.toLowerCase(), u);
      for (const row of res.rows) {
        byEmail.set(row.email.toLowerCase(), {
          id: row.id,
          name: row.name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
          createdAt: typeof row.created_at === 'string' ? row.created_at : row.created_at.toISOString(),
        });
      }
      return Array.from(byEmail.values());
    } catch {
      // Fallback safely if table not yet initialized
    }
  }
  return store.users;
}

export async function findUserByEmail(email: string): Promise<StoredUserRecord | undefined> {
  const norm = email.trim().toLowerCase();
  const users = await getUsersList();
  return users.find((u) => u.email.toLowerCase() === norm);
}

export async function findUserById(id: string): Promise<StoredUserRecord | undefined> {
  const users = await getUsersList();
  return users.find((u) => u.id === id);
}

export async function createUserRecord(user: StoredUserRecord): Promise<StoredUserRecord> {
  const store = readStore();
  writeStore({ ...store, users: [...store.users, user] });

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      await pgPool.query(
        `INSERT INTO isa_users (id, name, email, password_hash, role, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO NOTHING`,
        [user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt]
      );
    } catch {
      // Non-fatal if PG schema hasn't been initialized
    }
  }
  return user;
}

export async function updateUserRole(userId: string, role: UserRole): Promise<StoredUserRecord | null> {
  const store = readStore();
  let updated: StoredUserRecord | null = null;
  const users = store.users.map((u) => {
    if (u.id === userId) {
      updated = { ...u, role };
      return updated;
    }
    return u;
  });
  if (updated) {
    writeStore({ ...store, users });
  }

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
        role: UserRole;
        created_at: Date | string;
      }>(
        'UPDATE isa_users SET role = $2 WHERE id = $1 RETURNING id, name, email, password_hash, role, created_at',
        [userId, role]
      );
      if (res.rows[0] && !updated) {
        const row = res.rows[0];
        updated = {
          id: row.id,
          name: row.name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
          createdAt: typeof row.created_at === 'string' ? row.created_at : row.created_at.toISOString(),
        };
      }
    } catch {
      // ignore
    }
  }
  return updated;
}

export async function hasAdminUser(): Promise<boolean> {
  const users = await getUsersList();
  return users.some((u) => u.role === 'admin');
}

export async function getBookmarksForUser(userId: string): Promise<BookmarkItem[]> {
  const store = readStore();
  const localItems = store.bookmarks.filter((b) => b.userId === userId);
  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query<{
        id: string;
        user_id: string;
        entry_id: string;
        note: string | null;
        created_at: Date | string;
      }>(
        'SELECT id, user_id, entry_id, note, created_at FROM isa_bookmarks WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );
      const byId = new Map<string, BookmarkItem>();
      for (const b of localItems) byId.set(b.id, b);
      for (const row of res.rows) {
        byId.set(row.id, {
          id: row.id,
          userId: row.user_id,
          entryId: row.entry_id,
          note: row.note || undefined,
          createdAt: typeof row.created_at === 'string' ? row.created_at : row.created_at.toISOString(),
        });
      }
      return Array.from(byId.values());
    } catch {
      // fallback
    }
  }
  return localItems;
}

export async function addBookmark(item: BookmarkItem): Promise<BookmarkItem> {
  const store = readStore();
  const exists = store.bookmarks.find(
    (b) => b.userId === item.userId && b.entryId === item.entryId
  );
  if (exists) return exists;
  writeStore({ ...store, bookmarks: [item, ...store.bookmarks] });

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      await pgPool.query(
        `INSERT INTO isa_bookmarks (id, user_id, entry_id, note, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [item.id, item.userId, item.entryId, item.note ?? null, item.createdAt]
      );
    } catch {
      // ignore
    }
  }
  return item;
}

export async function removeBookmark(userId: string, bookmarkId: string): Promise<boolean> {
  const store = readStore();
  const next = store.bookmarks.filter((b) => !(b.userId === userId && b.id === bookmarkId));
  writeStore({ ...store, bookmarks: next });

  let pgDeleted = false;
  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query(
        'DELETE FROM isa_bookmarks WHERE id = $1 AND user_id = $2',
        [bookmarkId, userId]
      );
      pgDeleted = (res.rowCount ?? 0) > 0;
    } catch {
      // ignore
    }
  }
  return next.length !== store.bookmarks.length || pgDeleted;
}

export async function getChatsForUser(userId: string): Promise<ChatHistoryItem[]> {
  const store = readStore();
  const localChats = store.chats.filter((c) => c.userId === userId);
  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query<{
        id: string;
        user_id: string;
        query: string;
        language: ChatHistoryItem['language'];
        response: ChatHistoryItem['response'];
        created_at: Date | string;
      }>(
        'SELECT id, user_id, query, language, response, created_at FROM isa_chat_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
        [userId]
      );
      const byId = new Map<string, ChatHistoryItem>();
      for (const c of localChats) byId.set(c.id, c);
      for (const row of res.rows) {
        byId.set(row.id, {
          id: row.id,
          userId: row.user_id,
          query: row.query,
          language: row.language,
          response: row.response,
          createdAt: typeof row.created_at === 'string' ? row.created_at : row.created_at.toISOString(),
        });
      }
      return Array.from(byId.values());
    } catch {
      // fallback
    }
  }
  return localChats;
}

export async function addChatHistory(item: ChatHistoryItem): Promise<ChatHistoryItem> {
  const store = readStore();
  writeStore({ ...store, chats: [item, ...store.chats].slice(0, 100) });

  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      await pgPool.query(
        `INSERT INTO isa_chat_history (id, user_id, query, language, response, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6)
         ON CONFLICT (id) DO NOTHING`,
        [item.id, item.userId, item.query, item.language, JSON.stringify(item.response), item.createdAt]
      );
    } catch {
      // ignore
    }
  }
  return item;
}

export async function removeChatHistory(userId: string, chatId: string): Promise<boolean> {
  const store = readStore();
  const next = store.chats.filter((c) => !(c.userId === userId && c.id === chatId));
  writeStore({ ...store, chats: next });

  let pgDeleted = false;
  const pgPool = getPostgresPool();
  if (pgPool) {
    try {
      const res = await pgPool.query(
        'DELETE FROM isa_chat_history WHERE id = $1 AND user_id = $2',
        [chatId, userId]
      );
      pgDeleted = (res.rowCount ?? 0) > 0;
    } catch {
      // ignore
    }
  }
  return next.length !== store.chats.length || pgDeleted;
}

export async function addFeedbackRecord(record: FeedbackRecord): Promise<FeedbackRecord> {
  const store = readStore();
  writeStore({ ...store, feedbacks: [record, ...store.feedbacks].slice(0, 200) });
  return record;
}

export async function getFeedbackRecords(): Promise<FeedbackRecord[]> {
  return readStore().feedbacks;
}

export async function addDonationLocal(record: DonationRecord): Promise<DonationRecord> {
  const store = readStore();
  writeStore({ ...store, donations: [record, ...store.donations].slice(0, 200) });
  return record;
}

export async function getDonationsLocal(): Promise<DonationRecord[]> {
  return readStore().donations;
}

export async function getLocalAppConfig(): Promise<AppConfigState> {
  return readStore().appConfig;
}

export async function updateLocalAppConfig(patch: Partial<AppConfigState>): Promise<AppConfigState> {
  const store = readStore();
  const next: AppConfigState = {
    ...store.appConfig,
    ...patch,
    id: 'global',
    updatedAt: new Date().toISOString(),
  };
  writeStore({ ...store, appConfig: next });
  return next;
}
