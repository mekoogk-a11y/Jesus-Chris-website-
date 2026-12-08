import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTHOR_PROFILES,
  CURATED_LIBRARY_BOOKS,
  LIBRARY_CATEGORIES,
} from '../../src/lib/library/booksData.ts';
import { CURATED_RESEARCH_PAPERS } from '../../src/lib/library/researchPapersData.ts';
import {
  buildLibraryRagContextForGemini,
  classifyEntryToEpistemologyTier,
  generateSitemapXml,
  searchLibraryRag,
} from '../../src/lib/library/ragRetriever.ts';
import { getCombinedCuratedEntries } from '../../src/services/EissaKnowledgeEngine.ts';

test('Islamic Library defines all categories A-G and canonical treatises', () => {
  const codes = LIBRARY_CATEGORIES.map((c) => c.id);
  assert.deepEqual(codes, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);

  const slugs = new Set(CURATED_LIBRARY_BOOKS.map((b) => b.slug));
  assert.ok(slugs.has('al-jawab-al-sahih'), 'Ibn Taymiyyah Al-Jawab al-Sahih must exist');
  assert.ok(slugs.has('hidayat-al-hayara'), 'Ibn Qayyim Hidayat al-Hayara must exist');
  assert.ok(slugs.has('izhar-al-haqq'), 'Rahmatullah al-Hindi Izhar al-Haqq must exist');
  assert.ok(slugs.has('al-fisal-ibn-hazm'), 'Ibn Hazm Al-Fisal must exist');
  assert.ok(AUTHOR_PROFILES.length >= 5);

  const openBook = CURATED_LIBRARY_BOOKS.find((b) => b.slug === 'al-jawab-al-sahih')!;
  assert.equal(openBook.downloadAllowed, true);

  const restrictedBook = CURATED_LIBRARY_BOOKS.find(
    (b) => b.slug === 'paul-and-fourth-century-councils'
  )!;
  assert.equal(restrictedBook.downloadAllowed, false);
  assert.equal(restrictedBook.copyrightStatus, 'copyrighted_restricted');
});

test('searchLibraryRag retrieves page/volume citations and computes 5-tier summary', () => {
  const { hits, tierSummary } = searchLibraryRag({
    query: 'الجواب الصحيح ابن تيمية مجمع نيقية',
    language: 'ar',
    limit: 6,
  });

  assert.ok(hits.length >= 1, 'Expected RAG hits for Ibn Taymiyyah / Nicaea');
  const firstJawab = hits.find((h) => h.bookSlug === 'al-jawab-al-sahih');
  assert.ok(firstJawab, 'Expected hit from Al-Jawab al-Sahih');
  assert.ok(firstJawab.volumeNumber >= 1);
  assert.ok(firstJawab.pageNumber >= 1);
  assert.ok(firstJawab.edition.length > 5);
  assert.equal(
    tierSummary.primary_sources +
      tierSummary.commentaries +
      tierSummary.modern_studies +
      tierSummary.unrefereed_research +
      tierSummary.user_contributions,
    hits.length
  );
});

test('buildLibraryRagContextForGemini preserves strict separation of 5 epistemological tiers', () => {
  const entries = getCombinedCuratedEntries();
  const quran = entries.find((e) => e.verificationGrade === 'quran_qati')!;
  const tafsir = entries.find((e) => e.verificationGrade === 'tafsir_muatamad')!;
  assert.equal(classifyEntryToEpistemologyTier(quran), 'primary_sources');
  assert.equal(classifyEntryToEpistemologyTier(tafsir), 'commentaries');

  const { hits } = searchLibraryRag({
    query: 'الأناجيل اليونانية المخطوطة السينائية بولس',
    language: 'ar',
    limit: 8,
  });

  const json = buildLibraryRagContextForGemini(hits, [quran, tafsir], 'ar');
  const parsed = JSON.parse(json) as Record<string, unknown[]>;

  assert.ok(Array.isArray(parsed.primary_sources));
  assert.ok(Array.isArray(parsed.commentaries));
  assert.ok(Array.isArray(parsed.modern_studies));
  assert.ok(Array.isArray(parsed.unrefereed_research));
  assert.ok(Array.isArray(parsed.user_contributions));
  assert.ok(parsed.primary_sources.length >= 1);
  assert.ok(parsed.commentaries.length >= 1);
});

test('generateSitemapXml includes books, approved research papers, and excludes rejected/drafts', () => {
  const xml = generateSitemapXml(
    'https://almasih.example.org',
    CURATED_LIBRARY_BOOKS,
    CURATED_RESEARCH_PAPERS
  );

  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(xml, /https:\/\/almasih\.example\.org\/#library/);
  assert.match(xml, /https:\/\/almasih\.example\.org\/#book\/al-jawab-al-sahih/);

  const approved = CURATED_RESEARCH_PAPERS.find((p) => p.reviewStatus === 'approved')!;
  assert.ok(xml.includes(`#research/${encodeURIComponent(approved.slug)}`));

  const draft = CURATED_RESEARCH_PAPERS.find((p) => p.reviewStatus !== 'approved');
  if (draft) {
    assert.equal(xml.includes(`#research/${encodeURIComponent(draft.slug)}`), false);
  }
});
