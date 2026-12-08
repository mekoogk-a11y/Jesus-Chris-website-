import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../server.ts';
import { signAuthToken } from '../../src/lib/integrations/auth.ts';

async function withServer(run: (baseUrl: string) => Promise<void>) {
  process.env.NODE_ENV = 'test';
  const app = await createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
}

test('API Integration: public health, app-config, knowledge, feedback, donations, validation & RBAC', async () => {
  await withServer(async (baseUrl) => {
    // 1. /api/health
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; service: string };
    assert.equal(healthJson.ok, true);

    // 2. /api/app-config exposes ticker & non-secret config
    const cfgRes = await fetch(`${baseUrl}/api/app-config`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = (await cfgRes.json()) as {
      config: { tickerTextAr: string; geminiModel: string };
      allowedModels: string[];
    };
    assert.ok(cfgJson.config.tickerTextAr.length > 0);
    assert.ok(cfgJson.allowedModels.includes('gemini-4-hydrogen'));

    // 3. /api/knowledge returns curated Islamic & Biblical entries
    const kbRes = await fetch(`${baseUrl}/api/knowledge?q=John`);
    assert.equal(kbRes.status, 200);
    const kbJson = (await kbRes.json()) as { entries: Array<{ id: string }> };
    assert.ok(Array.isArray(kbJson.entries) && kbJson.entries.length >= 1);

    // 4. /api/chat validation & non-stream JSON response including libraryHits & tierSummary
    const badChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'a' }),
    });
    assert.equal(badChat.status, 400);

    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'الجواب الصحيح لابن تيمية ومجمع نيقية',
        language: 'ar',
        mode: 'smart',
        stream: false,
      }),
    });
    assert.equal(chatRes.status, 200);
    const chatData = (await chatRes.json()) as {
      answer: string;
      kbEntries: unknown[];
      libraryHits: Array<{ bookSlug: string; pageNumber: number }>;
      tierSummary: Record<string, number>;
    };
    assert.ok(typeof chatData.answer === 'string' && chatData.answer.length > 20);
    assert.ok(Array.isArray(chatData.kbEntries));
    assert.ok(Array.isArray(chatData.libraryHits) && chatData.libraryHits.length >= 1);
    assert.ok(chatData.libraryHits.some((h) => h.bookSlug === 'al-jawab-al-sahih'));
    assert.ok(chatData.tierSummary && typeof chatData.tierSummary.primary_sources === 'number');

    // 5. /api/speech & /api/promo-video input validation
    const badSpeech = await fetch(`${baseUrl}/api/speech`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'tts', text: '' }),
    });
    assert.equal(badSpeech.status, 400);

    const badPromoVoice = await fetch(`${baseUrl}/api/promo-video/voiceover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script: 'short', dialect: 'sudanese', voiceName: 'Fenrir' }),
    });
    assert.equal(badPromoVoice.status, 400);

    const badTranscode = await fetch(`${baseUrl}/api/promo-video/transcode`, {
      method: 'POST',
      headers: { 'Content-Type': 'video/webm' },
      body: Buffer.from('tiny'),
    });
    assert.equal(badTranscode.status, 400);

    // 6. /api/feedback submission
    const fbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 'helpful', comment: 'Clear distinction of sources' }),
    });
    assert.equal(fbRes.status, 201);

    // 7. /api/donations submission
    const donRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ donorName: 'Integration Tester', referenceNote: 'Support note' }),
    });
    assert.equal(donRes.status, 201);
    const donJson = (await donRes.json()) as { donation: { accountNumber: string } };
    assert.equal(donJson.donation.accountNumber, '2813955');

    // 8. Admin telemetry RBAC: unauthenticated -> 401; regular user -> 403
    const unauthTelemetry = await fetch(`${baseUrl}/api/admin/telemetry`);
    assert.equal(unauthTelemetry.status, 401);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Regular Reader',
        email: `reader_${Date.now()}@example.com`,
        password: 'password123',
        accountType: 'user',
      }),
    });
    assert.equal(regRes.status, 201);
    const { token } = (await regRes.json()) as { token: string };

    const forbiddenTelemetry = await fetch(`${baseUrl}/api/admin/telemetry`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(forbiddenTelemetry.status, 403);
  });
});

test('API Integration: Islamic Library A-G, copyright download lock (200/403), Research RBAC & Sitemap', async () => {
  await withServer(async (baseUrl) => {
    // 1. Overview & Search
    const ovRes = await fetch(`${baseUrl}/api/library/overview`);
    assert.equal(ovRes.status, 200);
    const ovJson = (await ovRes.json()) as {
      categories: Array<{ id: string }>;
      books: Array<{ slug: string }>;
      authors: unknown[];
      mostRead: unknown[];
    };
    assert.equal(ovJson.categories.length, 7);
    assert.ok(ovJson.books.length >= 7);
    assert.ok(ovJson.authors.length >= 5);

    const searchRes = await fetch(`${baseUrl}/api/library/search?q=${encodeURIComponent('ابن تيمية')}`);
    assert.equal(searchRes.status, 200);
    const searchJson = (await searchRes.json()) as { books: Array<{ slug: string }>; hits: unknown[] };
    assert.ok(searchJson.books.some((b) => b.slug === 'al-jawab-al-sahih'));
    assert.ok(searchJson.hits.length >= 1);

    // 2. Book Detail & Copyright Download Policy (200 for open, 403 for licensed/restricted)
    const detailRes = await fetch(`${baseUrl}/api/library/books/al-jawab-al-sahih`);
    assert.equal(detailRes.status, 200);

    const openDownload = await fetch(`${baseUrl}/api/library/books/al-jawab-al-sahih/download`);
    assert.equal(openDownload.status, 200);
    const downloadedText = await openDownload.text();
    assert.ok(downloadedText.includes('الجواب الصحيح لمن بدّل دين المسيح'));

    const licensedDownload = await fetch(`${baseUrl}/api/library/books/isa-creed-quran-sunnah/download`);
    assert.equal(licensedDownload.status, 403);
    const licensedErr = (await licensedDownload.json()) as { code: string };
    assert.equal(licensedErr.code, 'COPYRIGHT_RESTRICTED');

    const restrictedDownload = await fetch(
      `${baseUrl}/api/library/books/paul-and-fourth-century-councils/download`
    );
    assert.equal(restrictedDownload.status, 403);

    // 3. Dynamic /sitemap.xml
    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.match(sitemapRes.headers.get('content-type') || '', /application\/xml/);
    const xml = await sitemapRes.text();
    assert.ok(xml.includes('<urlset'));
    assert.ok(xml.includes('al-jawab-al-sahih'));

    // 4. Academic Research RBAC: unauthenticated -> 401; regular reader -> 403; researcher -> 201
    const unauthPaper = await fetch(`${baseUrl}/api/research/papers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        titleAr: 'دراسة تجريبية',
        researcherName: 'باحث',
        abstractAr: 'ملخص علمي محكم يتجاوز خمسة عشر حرفاً.',
      }),
    });
    assert.equal(unauthPaper.status, 401);

    const readerReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Reader Only',
        email: `reader2_${Date.now()}@example.com`,
        password: 'password123',
        accountType: 'user',
      }),
    });
    const { token: readerToken } = (await readerReg.json()) as { token: string };
    const forbiddenPaper = await fetch(`${baseUrl}/api/research/papers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${readerToken}`,
      },
      body: JSON.stringify({
        titleAr: 'محاولة غير مصرح بها',
        researcherName: 'قارئ',
        abstractAr: 'ملخص علمي محكم يتجاوز خمسة عشر حرفاً.',
      }),
    });
    assert.equal(forbiddenPaper.status, 403);

    const resReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dr Researcher',
        email: `researcher_${Date.now()}@example.com`,
        password: 'password123',
        accountType: 'researcher',
      }),
    });
    assert.equal(resReg.status, 201);
    const { token: researcherToken } = (await resReg.json()) as { token: string };

    const submitPaperRes = await fetch(`${baseUrl}/api/research/papers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${researcherToken}`,
      },
      body: JSON.stringify({
        titleAr: 'تاريخ تطور العقيدة النيقية في المشرق',
        researcherName: 'د. باحث تجريبي',
        categoryId: 'F',
        abstractAr: 'بحث تاريخي يوثق نصوص المجامع الكنسية الأولى ومقارنتها بالتراث الإسلامي.',
      }),
    });
    assert.equal(submitPaperRes.status, 201);
    const { paper } = (await submitPaperRes.json()) as {
      paper: { id: string; reviewStatus: string; epistemologyTier: string };
    };
    assert.equal(paper.reviewStatus, 'pending_review');
    assert.equal(paper.epistemologyTier, 'unrefereed_research');

    // Researcher cannot approve their own paper -> 403
    const resReviewAttempt = await fetch(`${baseUrl}/api/research/papers/${paper.id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${researcherToken}`,
      },
      body: JSON.stringify({ reviewStatus: 'approved' }),
    });
    assert.equal(resReviewAttempt.status, 403);

    // Editor approves the paper -> 200 & promoted to modern_studies
    const editorToken = signAuthToken({
      id: 'editor-test-id',
      name: 'Chief Editor',
      email: 'editor@example.com',
      passwordHash: 'unused',
      role: 'editor',
      createdAt: new Date().toISOString(),
    });
    const approveRes = await fetch(`${baseUrl}/api/research/papers/${paper.id}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ reviewStatus: 'approved', reviewerNotes: 'Approved by editorial board' }),
    });
    assert.equal(approveRes.status, 200);
    const approvedJson = (await approveRes.json()) as {
      paper: { reviewStatus: string; epistemologyTier: string };
    };
    assert.equal(approvedJson.paper.reviewStatus, 'approved');
    assert.equal(approvedJson.paper.epistemologyTier, 'modern_studies');
  });
});

