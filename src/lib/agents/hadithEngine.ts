import type { KnowledgeEntry } from '../../types/knowledge.ts';
import { rankEntriesByType } from './searchScoring.ts';

export function runHadithEngine(entries: KnowledgeEntry[], query: string, limit = 3): KnowledgeEntry[] {
  return rankEntriesByType(entries, ['hadith'], query, limit);
}
