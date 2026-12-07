import type { KnowledgeEntry } from '../../types/knowledge.ts';
import { rankEntriesByType } from './searchScoring.ts';

export function runTafsirEngine(entries: KnowledgeEntry[], query: string, limit = 3): KnowledgeEntry[] {
  return rankEntriesByType(entries, ['tafsir'], query, limit);
}
