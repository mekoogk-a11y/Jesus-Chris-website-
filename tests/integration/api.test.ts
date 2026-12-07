import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../server.ts';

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

    // 4. /api/chat validation & non-stream JSON response (or KB fallback when key absent)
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
        query: 'ما الفرق بين الأناجيل الإزائية وإنجيل يوحنا؟',
        language: 'ar',
        mode: 'smart',
        stream: false,
      }),
    });
    assert.equal(chatRes.status, 200);
    const chatData = (await chatRes.json()) as { answer: string; kbEntries: unknown[] };
    assert.ok(typeof chatData.answer === 'string' && chatData.answer.length > 20);
    assert.ok(Array.isArray(chatData.kbEntries) && chatData.kbEntries.length >= 1);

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
