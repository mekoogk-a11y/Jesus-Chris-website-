import type { KnowledgeEntry } from '../../types/knowledge.ts';
import { rankEntriesByType } from './searchScoring.ts';

export function runPaulEngine(entries: KnowledgeEntry[], query: string, limit = 3): KnowledgeEntry[] {
  return rankEntriesByType(entries, ['paul'], query, limit);
}
