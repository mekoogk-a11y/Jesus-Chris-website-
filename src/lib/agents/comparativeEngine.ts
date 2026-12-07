import type { ComparativeTopic, SupportedLanguage } from '../../types/knowledge.ts';
import { COMPARATIVE_TOPICS } from '../knowledge/comparative.ts';
import { normalizeArabicAndText, tokenizeQuery } from './searchScoring.ts';

export function runComparativeEngine(query: string, _lang: SupportedLanguage): ComparativeTopic[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];
  return COMPARATIVE_TOPICS.filter((topic) => {
    const bag = normalizeArabicAndText(
      [
        Object.values(topic.topic).join(' '),
        Object.values(topic.islamicPosition).join(' '),
        Object.values(topic.christianDevelopment).join(' '),
        Object.values(topic.academicAnalysis).join(' '),
        topic.islamicSources,
        topic.christianSources,
      ].join(' ')
    );
    return tokens.some((t) => bag.includes(t));
  });
}
