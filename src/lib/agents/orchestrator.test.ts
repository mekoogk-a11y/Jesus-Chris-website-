import test from 'node:test';
import assert from 'node:assert/strict';
import { KNOWLEDGE_ENTRIES } from '../knowledge/entries.ts';
import { orchestrateKnowledgeQuery } from './orchestrator.ts';
import { runResearchEngine } from './researchEngine.ts';
import { runQuranEngine } from './quranEngine.ts';
import { runPaulEngine } from './paulEngine.ts';
import { detectQueryLanguage, normalizeArabicAndText } from './searchScoring.ts';

test('Arabic normalizer strips diacritics and unifies hamza forms', () => {
  const normalized = normalizeArabicAndText('إِنِّي عَبْدُ اللَّهِ آتَانِي الْكِتَابَ');
  assert.equal(normalized.includes('اني عبد الله اتاني الكتاب'), true);
});

test('Language detector accurately identifies Arabic, English, French, and Turkish', () => {
  assert.equal(detectQueryLanguage('ما قصة كلام عيسى في المهد؟'), 'ar');
  assert.equal(detectQueryLanguage('What did Paul teach at the Jerusalem council?'), 'en');
  assert.equal(detectQueryLanguage('Quelle est l’histoire de Jésus dans le Coran ?'), 'fr');
  assert.equal(detectQueryLanguage('Hz. İsa hakkında bilgi nedir?'), 'tr');
});

test('QURAN ENGINE retrieves Surah Maryam cradle verses accurately', () => {
  const results = runQuranEngine(KNOWLEDGE_ENTRIES, 'كلام عيسى في المهد إني عبد الله');
  assert.ok(results.length >= 1);
  assert.equal(results.some((r) => r.id === 'q-maryam-29-34'), true);
});

test('PAUL ENGINE retrieves Paul of Tarsus & Jerusalem Council sources', () => {
  const results = runPaulEngine(KNOWLEDGE_ENTRIES, 'Paul of Tarsus Jerusalem council epistles');
  assert.ok(results.length >= 2);
  assert.equal(results.some((r) => r.id === 'p-paul-biography'), true);
});

test('ORCHESTRATOR refuses to fabricate answers for out-of-domain queries', () => {
  const packet = orchestrateKnowledgeQuery(KNOWLEDGE_ENTRIES, 'quantum computing superconducting qubit lattice');
  assert.equal(packet.orchestrated.insufficientEvidence, true);
  assert.equal(packet.orchestrated.sections.quran.length, 0);
  assert.equal(packet.orchestrated.sections.hadith.length, 0);
});

test('ORCHESTRATOR enforces no-fatwa methodological boundary', () => {
  const packet = orchestrateKnowledgeQuery(KNOWLEDGE_ENTRIES, 'أفتني هل يجوز لي صيام يوم كذا');
  assert.equal(packet.orchestrated.insufficientEvidence, true);
  assert.match(packet.orchestrated.answer, /فتاوى|fatwa/i);
});

test('RESEARCH ENGINE produces structured Markdown report with citations', () => {
  const report = runResearchEngine(KNOWLEDGE_ENTRIES, 'التوحيد في دعوة عيسى عليه السلام ومجمع نيقية', 'ar');
  assert.equal(report.insufficientEvidence, false);
  assert.ok(report.citations.length >= 2);
  assert.match(report.markdown, /# تقرير بحثي موثّق/);
  assert.match(report.markdown, /قائمة المراجع والروابط/);
});

test('Core Quran and Hadith records preserve Arabic original and attributed human translations', () => {
  const cradleVerse = KNOWLEDGE_ENTRIES.find((e) => e.id === 'q-maryam-29-34');
  const descentHadith = KNOWLEDGE_ENTRIES.find((e) => e.id === 'h-bukhari-3448');
  assert.ok(cradleVerse?.arabicOriginal && cradleVerse.translations);
  assert.ok(descentHadith?.arabicOriginal && descentHadith.translations);
  for (const code of ['en', 'fr', 'es', 'tr', 'ur', 'id'] as const) {
    assert.ok(cradleVerse.translations[code]?.text, `Missing ${code} translation on q-maryam-29-34`);
    assert.ok(cradleVerse.translations[code]?.translator, `Missing ${code} translator on q-maryam-29-34`);
    assert.ok(descentHadith.translations[code]?.text, `Missing ${code} translation on h-bukhari-3448`);
    assert.ok(descentHadith.translations[code]?.translator, `Missing ${code} translator on h-bukhari-3448`);
  }
});
