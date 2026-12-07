import type { KnowledgeEntry } from '../../types/knowledge.ts';
import { rankEntriesByType } from './searchScoring.ts';

export function runQuranEngine(entries: KnowledgeEntry[], query: string, limit = 4): KnowledgeEntry[] {
  return rankEntriesByType(entries, ['quran'], query, limit);
}
