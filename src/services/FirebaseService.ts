import {
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentSnapshot,
} from 'firebase/firestore';
import type { PublicUser, SupportedLanguage, UserRole } from '../types/knowledge.ts';
import type {
  AppConfigState,
  ChatMode,
  ConversationMessage,
  ConversationSummary,
  DonationRecord,
  FeedbackRecord,
  KnowledgeClassification,
  UserContributionItem,
} from '../types/eissa.ts';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase.ts';

export const ADMIN_EMAIL = 'mekoogk@gmail.com';

export function isBootstrappedAdminEmail(email?: string | null, verified?: boolean): boolean {
  return Boolean(verified && email && email.toLowerCase() === ADMIN_EMAIL);
}

function makeFirestoreSafeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
    : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

export async function signInWithGoogleFirebase(): Promise<{ user: PublicUser; idToken: string }> {
  const cred = await signInWithPopup(auth, googleProvider);
  const fbUser = cred.user;
  const idToken = await fbUser.getIdToken();
  const profile = await syncFirebaseUserProfile(fbUser);
  return { user: profile, idToken };
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function syncFirebaseUserProfile(fbUser: FirebaseUser): Promise<PublicUser> {
  const path = `Users/${fbUser.uid}`;
  const ref = doc(db, 'Users', fbUser.uid);
  const isRootAdmin = isBootstrappedAdminEmail(fbUser.email, fbUser.emailVerified);
  const defaultRole: UserRole = isRootAdmin ? 'admin' : 'user';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'User').slice(0, 120);
      const email = (fbUser.email || '').slice(0, 200);
      await setDoc(ref, {
        uid: fbUser.uid,
        displayName,
        email,
        role: defaultRole,
        preferredLang: 'ar',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: fbUser.uid,
        name: displayName,
        email,
        role: defaultRole,
        createdAt: new Date().toISOString(),
      };
    }

    const data = snap.data();
    const role: UserRole = isRootAdmin ? 'admin' : ((data.role as UserRole) || 'user');
    return {
      id: fbUser.uid,
      name: String(data.displayName || fbUser.displayName || 'User'),
      email: String(data.email || fbUser.email || ''),
      role,
      createdAt:
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createFirestoreConversation(params: {
  userId: string;
  title: string;
  language: SupportedLanguage;
  mode: ChatMode;
}): Promise<ConversationSummary> {
  const id = makeFirestoreSafeId('conv');
  const path = `Conversations/${id}`;
  try {
    await setDoc(doc(db, 'Conversations', id), {
      id,
      userId: params.userId,
      title: params.title.trim().slice(0, 200) || 'New Conversation',
      language: params.language,
      mode: params.mode,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return {
      id,
      userId: params.userId,
      title: params.title.trim().slice(0, 200) || 'New Conversation',
      language: params.language,
      mode: params.mode,
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function appendFirestoreMessage(params: {
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  classification: KnowledgeClassification;
  sourceUrls: string[];
  searchUsed: boolean;
  modelUsed?: string;
  latencyMs?: number;
  nextMessageCount: number;
}): Promise<string> {
  const msgId = makeFirestoreSafeId('msg');
  const path = `Conversations/${params.conversationId}/Messages/${msgId}`;
  try {
    await setDoc(doc(db, 'Conversations', params.conversationId, 'Messages', msgId), {
      id: msgId,
      conversationId: params.conversationId,
      userId: params.userId,
      role: params.role,
      content: params.content.slice(0, 15900),
      classification: params.classification,
      sourceUrls: params.sourceUrls.slice(0, 20),
      searchUsed: params.searchUsed,
      ...(params.modelUsed ? { modelUsed: params.modelUsed.slice(0, 80) } : {}),
      ...(typeof params.latencyMs === 'number' ? { latencyMs: Math.round(params.latencyMs) } : {}),
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'Conversations', params.conversationId), {
      messageCount: params.nextMessageCount,
      updatedAt: serverTimestamp(),
    });
    return msgId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listUserConversationsPaginated(params: {
  userId: string;
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<{ items: ConversationSummary[]; lastDoc: DocumentSnapshot | null; hasMore: boolean }> {
  const path = 'Conversations';
  const pageSize = Math.min(params.pageSize ?? 10, 25);
  try {
    const q = params.cursor
      ? query(
          collection(db, 'Conversations'),
          where('userId', '==', params.userId),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          startAfter(params.cursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, 'Conversations'),
          where('userId', '==', params.userId),
          orderBy('updatedAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(pageSize + 1)
        );
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const sliced = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items: ConversationSummary[] = sliced.map((d) => {
      const v = d.data();
      return {
        id: String(v.id || d.id),
        userId: String(v.userId),
        title: String(v.title),
        language: (v.language as SupportedLanguage) || 'ar',
        mode: (v.mode as ChatMode) || 'smart',
        messageCount: Number(v.messageCount || 0),
        createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: v.updatedAt?.toDate ? v.updatedAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
    return {
      items,
      lastDoc: sliced.length > 0 ? sliced[sliced.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadConversationMessages(
  conversationId: string,
  userId: string
): Promise<ConversationMessage[]> {
  const path = `Conversations/${conversationId}/Messages`;
  try {
    const q = query(
      collection(db, 'Conversations', conversationId, 'Messages'),
      where('userId', '==', userId),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const v = d.data();
      const urls = Array.isArray(v.sourceUrls) ? (v.sourceUrls as string[]) : [];
      return {
        id: String(v.id || d.id),
        conversationId,
        role: v.role === 'user' ? 'user' : 'assistant',
        content: String(v.content || ''),
        classification: (v.classification as KnowledgeClassification) || 'verified',
        mode: v.searchUsed ? 'google_grounded' : 'smart',
        sources: urls.map((u) => ({
          title: u,
          siteName: (() => {
            try {
              return new URL(u).hostname.replace(/^www\./, '');
            } catch {
              return 'source';
            }
          })(),
          url: u,
          classification: 'verified',
        })),
        searchUsed: Boolean(v.searchUsed),
        modelUsed: v.modelUsed ? String(v.modelUsed) : undefined,
        latencyMs: typeof v.latencyMs === 'number' ? v.latencyMs : undefined,
        createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitUserContributionToFirestore(params: {
  authorId: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
  category: string;
  sourceRef?: string;
  sourceUrl?: string;
}): Promise<string> {
  const id = makeFirestoreSafeId('kb');
  const path = `KnowledgeBase/${id}`;
  try {
    await setDoc(doc(db, 'KnowledgeBase', id), {
      id,
      titleAr: params.titleAr.trim().slice(0, 300),
      titleEn: (params.titleEn || params.titleAr).trim().slice(0, 300),
      contentAr: params.contentAr.trim().slice(0, 12000),
      contentEn: (params.contentEn || params.contentAr).trim().slice(0, 12000),
      category: params.category.trim().slice(0, 80) || 'historical',
      classification: 'user_contribution',
      authorId: params.authorId,
      ...(params.sourceRef ? { sourceRef: params.sourceRef.trim().slice(0, 400) } : {}),
      ...(params.sourceUrl ? { sourceUrl: params.sourceUrl.trim().slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitFeedbackToFirestore(params: {
  userId: string;
  conversationId?: string;
  messageId?: string;
  rating: 'helpful' | 'needs_review';
  comment?: string;
}): Promise<string> {
  const id = makeFirestoreSafeId('fb');
  const path = `Feedback/${id}`;
  try {
    await setDoc(doc(db, 'Feedback', id), {
      id,
      userId: params.userId,
      ...(params.conversationId ? { conversationId: params.conversationId } : {}),
      ...(params.messageId ? { messageId: params.messageId } : {}),
      rating: params.rating,
      ...(params.comment ? { comment: params.comment.trim().slice(0, 1500) } : {}),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitDonationToFirestore(params: {
  userId: string;
  donorName: string;
  referenceNote?: string;
}): Promise<string> {
  const id = makeFirestoreSafeId('don');
  const path = `Donations/${id}`;
  try {
    await setDoc(doc(db, 'Donations', id), {
      id,
      userId: params.userId,
      donorName: params.donorName.trim().slice(0, 120),
      bankName: 'بنك الخرطوم — Bank of Khartoum',
      accountNumber: '2813955',
      ...(params.referenceNote ? { referenceNote: params.referenceNote.trim().slice(0, 400) } : {}),
      status: 'declared',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchFirestoreAppConfig(): Promise<AppConfigState | null> {
  const path = 'AppSettings/global';
  try {
    const snap = await getDoc(doc(db, 'AppSettings', 'global'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: 'global',
      tickerTextAr: String(d.tickerTextAr || 'تعرّف على المسيح'),
      tickerTextEn: String(d.tickerTextEn || 'Know the Messiah'),
      tickerEnabled: d.tickerEnabled !== false,
      geminiModel: String(d.geminiModel || 'gemini-4-hydrogen'),
      thinkingLevel: (d.thinkingLevel as 'LOW' | 'MEDIUM' | 'HIGH') || 'LOW',
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function saveFirestoreAppConfig(params: {
  adminUid: string;
  tickerTextAr: string;
  tickerTextEn: string;
  tickerEnabled: boolean;
  geminiModel: string;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}): Promise<void> {
  const path = 'AppSettings/global';
  try {
    await setDoc(doc(db, 'AppSettings', 'global'), {
      id: 'global',
      tickerTextAr: params.tickerTextAr.trim().slice(0, 200),
      tickerTextEn: params.tickerTextEn.trim().slice(0, 200),
      tickerEnabled: params.tickerEnabled,
      geminiModel: params.geminiModel.trim().slice(0, 64),
      thinkingLevel: params.thinkingLevel,
      updatedBy: params.adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface AdminFirestoreDashboardData {
  usersCount: number;
  conversationsCount: number;
  feedbacks: FeedbackRecord[];
  donations: DonationRecord[];
  contributions: UserContributionItem[];
}

export async function loadAdminFirestoreOverview(): Promise<AdminFirestoreDashboardData> {
  try {
    const [usersAgg, convAgg, fbSnap, donSnap, kbSnap] = await Promise.all([
      getCountFromServer(collection(db, 'Users')),
      getCountFromServer(collection(db, 'Conversations')),
      getDocs(query(collection(db, 'Feedback'), orderBy('createdAt', 'desc'), limit(25))),
      getDocs(query(collection(db, 'Donations'), orderBy('createdAt', 'desc'), limit(25))),
      getDocs(query(collection(db, 'KnowledgeBase'), orderBy('updatedAt', 'desc'), limit(40))),
    ]);

    return {
      usersCount: usersAgg.data().count,
      conversationsCount: convAgg.data().count,
      feedbacks: fbSnap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          userId: String(v.userId),
          conversationId: v.conversationId ? String(v.conversationId) : undefined,
          messageId: v.messageId ? String(v.messageId) : undefined,
          rating: v.rating === 'needs_review' ? 'needs_review' : 'helpful',
          comment: v.comment ? String(v.comment) : undefined,
          status: v.status === 'reviewed' ? 'reviewed' : 'open',
          createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
      }),
      donations: donSnap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          userId: String(v.userId),
          donorName: String(v.donorName),
          bankName: String(v.bankName),
          accountNumber: String(v.accountNumber),
          referenceNote: v.referenceNote ? String(v.referenceNote) : undefined,
          status: v.status === 'acknowledged' ? 'acknowledged' : 'declared',
          createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
      }),
      contributions: kbSnap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          titleAr: String(v.titleAr),
          titleEn: String(v.titleEn),
          contentAr: String(v.contentAr),
          contentEn: String(v.contentEn),
          category: String(v.category),
          classification: (v.classification as KnowledgeClassification) || 'user_contribution',
          authorId: String(v.authorId),
          sourceRef: v.sourceRef ? String(v.sourceRef) : undefined,
          sourceUrl: v.sourceUrl ? String(v.sourceUrl) : undefined,
          createdAt: v.createdAt?.toDate ? v.createdAt.toDate().toISOString() : new Date().toISOString(),
          updatedAt: v.updatedAt?.toDate ? v.updatedAt.toDate().toISOString() : new Date().toISOString(),
        };
      }),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'AdminDashboard');
  }
}

export async function adminUpdateContributionClassification(
  itemId: string,
  classification: KnowledgeClassification
): Promise<void> {
  const path = `KnowledgeBase/${itemId}`;
  try {
    await updateDoc(doc(db, 'KnowledgeBase', itemId), {
      classification,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminAcknowledgeDonation(donationId: string): Promise<void> {
  const path = `Donations/${donationId}`;
  try {
    await updateDoc(doc(db, 'Donations', donationId), {
      status: 'acknowledged',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminMarkFeedbackReviewed(feedbackId: string): Promise<void> {
  const path = `Feedback/${feedbackId}`;
  try {
    await updateDoc(doc(db, 'Feedback', feedbackId), {
      status: 'reviewed',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
