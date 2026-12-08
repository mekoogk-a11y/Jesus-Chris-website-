export type SupportedLanguage = 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'ur' | 'id';

export type EvidenceType =
  | 'quran'
  | 'tafsir'
  | 'hadith'
  | 'history'
  | 'paul'
  | 'comparative';

export type VerificationGrade =
  | 'quran_qati'
  | 'sahih'
  | 'hasan'
  | 'tafsir_muatamad'
  | 'historical_primary'
  | 'academic_consensus';

export type UserRole = 'admin' | 'editor' | 'researcher' | 'reader' | 'user';

export interface LocalizedText {
  ar: string;
  en: string;
  fr?: string;
  es?: string;
  tr?: string;
  ur?: string;
  id?: string;
}

export interface VerifiedTranslation {
  text: string;
  translator: string;
}

export interface KnowledgeEntry {
  id: string;
  sectionSlug: string;
  evidenceType: EvidenceType;
  title: LocalizedText;
  arabicOriginal?: string;
  surahName?: string;
  surahNumber?: number;
  ayahNumber?: string;
  tafsirBook?: string;
  mufassir?: string;
  volume?: string;
  page?: string;
  hadithCollection?: string;
  hadithNumber?: string;
  narrator?: string;
  hadithGrade?: string;
  historicalAuthor?: string;
  historicalWork?: string;
  historicalOriginalText?: string;
  translations?: Partial<Record<SupportedLanguage, VerifiedTranslation>>;
  summary: LocalizedText;
  verificationGrade: VerificationGrade;
  sourceUrl: string;
  updatedAt: string;
  keywords: string[];
}

export interface EncyclopediaSection {
  id: number;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  overview: LocalizedText;
  keyPoints: Record<'ar' | 'en', string[]>;
  primaryEvidenceIds: string[];
}

export interface TimelineEvent {
  id: string;
  era: 'prophetic' | 'apostolic' | 'conciliar' | 'eschatological';
  order: number;
  dateLabel: LocalizedText;
  title: LocalizedText;
  description: LocalizedText;
  evidenceIds: string[];
  sourceNote: LocalizedText;
}

export interface ComparativeTopic {
  id: string;
  topic: LocalizedText;
  islamicPosition: LocalizedText;
  islamicSources: string;
  christianDevelopment: LocalizedText;
  christianSources: string;
  academicAnalysis: LocalizedText;
}

export type AgentEngineName =
  | 'ORCHESTRATOR'
  | 'QURAN ENGINE'
  | 'TAFSIR ENGINE'
  | 'HADITH ENGINE'
  | 'HISTORY ENGINE'
  | 'PAUL ENGINE'
  | 'COMPARATIVE ENGINE'
  | 'RESEARCH ENGINE';

export interface AgentTraceStep {
  engine: AgentEngineName;
  matchedCount: number;
  status: 'executed' | 'skipped';
  note: string;
}

export interface OrchestratorResponse {
  query: string;
  detectedLanguage: SupportedLanguage;
  synthesisMode: 'gemini_grounded' | 'structured_knowledge_engine';
  insufficientEvidence: boolean;
  answer: string;
  sections: {
    quran: KnowledgeEntry[];
    tafsir: KnowledgeEntry[];
    hadith: KnowledgeEntry[];
    history: KnowledgeEntry[];
    paul: KnowledgeEntry[];
    comparative: KnowledgeEntry[];
  };
  agentTrace: AgentTraceStep[];
  methodologyNote: string;
  aiNote?: string;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  envVar: string;
  configured: boolean;
  connected: boolean;
  status: 'connected' | 'unconfigured' | 'error' | 'local_fallback';
  message: string;
  checkedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface BookmarkItem {
  id: string;
  userId: string;
  entryId: string;
  note?: string;
  createdAt: string;
}

export interface ChatHistoryItem {
  id: string;
  userId: string;
  query: string;
  language: SupportedLanguage;
  response: OrchestratorResponse;
  createdAt: string;
}
