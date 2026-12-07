import type { KnowledgeEntry, SupportedLanguage } from '../types/knowledge.ts';
import type { KnowledgeClassification } from '../types/eissa.ts';
import { KNOWLEDGE_ENTRIES } from '../lib/knowledge/entries.ts';
import { CHRISTIANITY_CONTEXT_ENTRIES } from '../lib/knowledge/christianityEntries.ts';
import {
  normalizeArabicAndText,
  scoreEntry,
  tokenizeQuery,
} from '../lib/agents/searchScoring.ts';
import { pickLocalized } from '../lib/i18n/translations.ts';

export interface CuratedSearchHit {
  entry: KnowledgeEntry;
  score: number;
  classification: KnowledgeClassification;
}

const EISSA_DOMAIN_SYNONYMS: Record<string, string[]> = {
  الكتاب: ['المقدس', 'bible', 'scripture', 'توارة', 'انجيل'],
  المقدس: ['bible', 'الكتاب', 'عهد'],
  انجيل: ['gospel', 'synoptic', 'يوحنا', 'متى', 'مرقس', 'لوقا'],
  الانجيل: ['gospel', 'synoptic', 'يوحنا', 'متى', 'مرقس', 'لوقا'],
  bible: ['الكتاب', 'المقدس', 'testament', 'canon', 'gospel'],
  gospel: ['انجيل', 'الانجيل', 'synoptic', 'matthew', 'mark', 'luke', 'john'],
  ارثوذكس: ['الأرثوذكسية', 'orthodox', 'خلقيدونية'],
  كاثوليك: ['الكاثوليكية', 'catholic', 'بابا'],
  بروتستانت: ['البروتستانتية', 'protestant', 'reformation'],
  مخطوطات: ['manuscripts', 'dead sea scrolls', 'قمران', 'السينائية'],
  ارامية: ['الآرامية', 'aramaic', 'جليل'],
  يونانية: ['اليونانية', 'koine', 'greek'],
};

export function getCombinedCuratedEntries(extraEntries: KnowledgeEntry[] = []): KnowledgeEntry[] {
  const byId = new Map<string, KnowledgeEntry>();
  for (const e of KNOWLEDGE_ENTRIES) byId.set(e.id, e);
  for (const e of CHRISTIANITY_CONTEXT_ENTRIES) byId.set(e.id, e);
  for (const e of extraEntries) byId.set(e.id, e);
  return Array.from(byId.values());
}

export function classifyEntryEpistemology(entry: KnowledgeEntry): KnowledgeClassification {
  if (
    entry.verificationGrade === 'quran_qati' ||
    entry.verificationGrade === 'sahih' ||
    entry.verificationGrade === 'hasan' ||
    entry.verificationGrade === 'historical_primary'
  ) {
    return 'verified';
  }
  if (entry.verificationGrade === 'tafsir_muatamad' || entry.verificationGrade === 'academic_consensus') {
    return 'interpretation';
  }
  return 'under_review';
}

export function expandEissaTokens(query: string): string[] {
  const base = tokenizeQuery(query);
  const expanded = new Set(base);
  for (const token of base) {
    const extra = EISSA_DOMAIN_SYNONYMS[token];
    if (extra) {
      for (const word of extra) {
        expanded.add(normalizeArabicAndText(word));
      }
    }
  }
  return Array.from(expanded);
}

export function searchEissaKnowledge(
  entries: KnowledgeEntry[],
  query: string,
  limit = 6
): CuratedSearchHit[] {
  const tokens = expandEissaTokens(query);
  if (tokens.length === 0) return [];

  const ranked = entries
    .map((entry) => {
      // Score with expanded tokens
      const baseScore = scoreEntry(entry, tokens);
      const normQ = normalizeArabicAndText(query);
      const titleNorm = normalizeArabicAndText(`${entry.title.ar} ${entry.title.en}`);
      const exactBonus = normQ.length >= 3 && titleNorm.includes(normQ) ? 8 : 0;
      return {
        entry,
        score: baseScore + exactBonus,
        classification: classifyEntryEpistemology(entry),
      };
    })
    .filter((hit) => hit.score >= 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return ranked;
}

export function buildKnowledgeContextForGemini(
  hits: CuratedSearchHit[],
  language: SupportedLanguage
): string {
  if (hits.length === 0) {
    return '[]';
  }
  return JSON.stringify(
    hits.map((h) => ({
      id: h.entry.id,
      classification: h.classification,
      type: h.entry.evidenceType,
      title: pickLocalized(h.entry.title, language),
      arabicOriginal: h.entry.arabicOriginal,
      historicalSource: h.entry.historicalWork || h.entry.tafsirBook || h.entry.hadithCollection || h.entry.surahName,
      authorOrNarrator: h.entry.historicalAuthor || h.entry.mufassir || h.entry.narrator,
      summary: pickLocalized(h.entry.summary, language),
      sourceUrl: h.entry.sourceUrl,
    })),
    null,
    2
  );
}
