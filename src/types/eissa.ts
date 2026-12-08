import type { KnowledgeEntry, SupportedLanguage } from './knowledge.ts';
import type { EpistemologyTier, LibraryRagHit } from './library.ts';

export type KnowledgeClassification =
  | 'verified'
  | 'under_review'
  | 'user_contribution'
  | 'interpretation';

export type ChatMode = 'smart' | 'google_grounded';

export interface GroundingSource {
  title: string;
  siteName: string;
  url: string;
  classification: KnowledgeClassification;
  snippet?: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  classification: KnowledgeClassification;
  mode: ChatMode;
  sources: GroundingSource[];
  kbEntries?: KnowledgeEntry[];
  libraryHits?: LibraryRagHit[];
  tierSummary?: Partial<Record<EpistemologyTier, number>>;
  searchUsed: boolean;
  modelUsed?: string;
  ttftMs?: number;
  latencyMs?: number;
  searchMs?: number;
  cached?: boolean;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  userId: string;
  title: string;
  language: SupportedLanguage;
  mode: ChatMode;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TelemetryErrorRecord {
  id: string;
  route: string;
  code: string;
  message: string;
  timestamp: string;
}

export interface TelemetryRequestRecord {
  id: string;
  route: string;
  mode: ChatMode;
  model: string;
  ttftMs: number;
  totalMs: number;
  searchMs: number;
  cached: boolean;
  ok: boolean;
  timestamp: string;
}

export interface TelemetrySnapshot {
  requestsTotal: number;
  failedRequests: number;
  cachedHits: number;
  groundingCalls: number;
  avgTtftMs: number;
  avgTotalMs: number;
  avgSearchMs: number;
  activeModel: string;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  recentErrors: TelemetryErrorRecord[];
  recentRequests: TelemetryRequestRecord[];
}

export interface AppConfigState {
  id: string;
  tickerTextAr: string;
  tickerTextEn: string;
  tickerEnabled: boolean;
  geminiModel: string;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  updatedAt: string;
}

export interface DonationRecord {
  id: string;
  userId: string;
  donorName: string;
  bankName: string;
  accountNumber: string;
  referenceNote?: string;
  status: 'declared' | 'acknowledged';
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  userId: string;
  conversationId?: string;
  messageId?: string;
  rating: 'helpful' | 'needs_review';
  comment?: string;
  status: 'open' | 'reviewed';
  createdAt: string;
}

export interface UserContributionItem {
  id: string;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
  category: string;
  classification: KnowledgeClassification;
  authorId: string;
  sourceRef?: string;
  sourceUrl?: string;
  createdAt: string;
  updatedAt: string;
}
