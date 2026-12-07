import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKnowledgeContextForGemini,
  classifyEntryEpistemology,
  getCombinedCuratedEntries,
  searchEissaKnowledge,
} from '../../src/services/EissaKnowledgeEngine.ts';
import {
  classifyGroundingDomain,
  extractGroundedSources,
  sanitizeExternalUrl,
} from '../../src/services/GoogleResearchEngine.ts';

test('EissaKnowledgeEngine merges Islamic & Christianity entries and retrieves Biblical context', () => {
  const combined = getCombinedCuratedEntries();
  assert.ok(combined.some((e) => e.id === 'bib-synoptic-john'));
  assert.ok(combined.some((e) => e.id === 'q-maryam-29-34'));

  const hits = searchEissaKnowledge(combined, 'الأناجيل الإزائية وإنجيل يوحنا', 5);
  assert.ok(hits.length >= 1);
  assert.equal(hits.some((h) => h.entry.id === 'bib-synoptic-john'), true);

  const ctx = buildKnowledgeContextForGemini(hits, 'ar');
  const parsed = JSON.parse(ctx) as Array<{ id: string }>;
  assert.ok(Array.isArray(parsed) && parsed.length >= 1);
});

test('classifyEntryEpistemology separates verified texts from scholarly interpretations', () => {
  const combined = getCombinedCuratedEntries();
  const quran = combined.find((e) => e.id === 'q-maryam-29-34')!;
  const tafsir = combined.find((e) => e.verificationGrade === 'tafsir_muatamad')!;
  assert.equal(classifyEntryEpistemology(quran), 'verified');
  assert.equal(classifyEntryEpistemology(tafsir), 'interpretation');
});

test('GoogleResearchEngine sanitizes URLs and filters unsafe protocols', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('ftp://example.com/file'), null);
  assert.equal(sanitizeExternalUrl('https://www.britannica.com/topic/Jesus'), 'https://www.britannica.com/topic/Jesus');

  assert.equal(classifyGroundingDomain('https://www.vatican.va/archive/ENG0015/_INDEX.HTM'), 'verified');
  assert.equal(classifyGroundingDomain('https://example.edu/paper'), 'interpretation');
  assert.equal(classifyGroundingDomain('https://randomblog.example.com/post'), 'under_review');

  const extracted = extractGroundedSources([
    { web: { uri: 'https://www.britannica.com/topic/Gospel-According-to-John', title: 'Gospel According to John' } },
    { web: { uri: 'javascript:evil()', title: 'Bad Link' } },
    { web: { uri: 'https://www.britannica.com/topic/Gospel-According-to-John', title: 'Duplicate' } },
  ]);

  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].siteName, 'britannica.com');
  assert.equal(extracted[0].classification, 'verified');
});
