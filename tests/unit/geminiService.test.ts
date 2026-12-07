import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_GEMINI_MODELS,
  buildCacheKey,
  clearGeminiCache,
  getRuntimeGeminiConfig,
  trimConversationContext,
  updateRuntimeGeminiConfig,
} from '../../src/services/GeminiService.ts';
import {
  getTelemetrySnapshot,
  recordErrorTelemetry,
  recordRequestTelemetry,
  resetTelemetryForTest,
} from '../../src/services/TelemetryService.ts';

test('trimConversationContext enforces message count and character limits', () => {
  const longHistory = Array.from({ length: 14 }, (_, idx) => ({
    role: idx % 2 === 0 ? ('user' as const) : ('assistant' as const),
    content: `Turn ${idx}: ` + 'a'.repeat(1200),
  }));

  const trimmed = trimConversationContext(longHistory, 8, 4000);
  assert.ok(trimmed.length <= 4);
  assert.ok(trimmed.length >= 1);
  // Preserves most recent turn
  assert.match(trimmed[trimmed.length - 1].content, /^Turn 13:/);
});

test('buildCacheKey skips caching when conversation history is present and normalizes standalone queries', () => {
  assert.equal(buildCacheKey('What is the Gospel of John?', 'en', 'smart', true), null);
  const k1 = buildCacheKey('  What is the Gospel of John? ', 'en', 'smart', false);
  const k2 = buildCacheKey('what is the gospel of john?', 'en', 'smart', false);
  assert.ok(k1);
  assert.equal(k1, k2);
  clearGeminiCache();
});

test('updateRuntimeGeminiConfig validates allowlisted models and thinking levels', () => {
  const initial = getRuntimeGeminiConfig();
  assert.ok((ALLOWED_GEMINI_MODELS as readonly string[]).includes(initial.model));

  const updated = updateRuntimeGeminiConfig({
    model: 'gemini-3.1-flash-lite',
    thinkingLevel: 'MEDIUM',
  });
  assert.equal(updated.model, 'gemini-3.1-flash-lite');
  assert.equal(updated.thinkingLevel, 'MEDIUM');

  // Rejects unknown invented model names
  const rejected = updateRuntimeGeminiConfig({
    model: 'gemini-nonexistent-99',
    thinkingLevel: 'LOW',
  });
  assert.equal(rejected.model, 'gemini-3.1-flash-lite');
  assert.equal(rejected.thinkingLevel, 'LOW');

  // Restore default free-tier model
  updateRuntimeGeminiConfig({ model: 'gemini-4-hydrogen', thinkingLevel: 'LOW' });
});

test('TelemetryService records real request metrics, cache hits, grounding calls, and error records', () => {
  resetTelemetryForTest();
  recordRequestTelemetry({
    route: '/api/chat',
    mode: 'smart',
    model: 'gemini-4-hydrogen',
    ttftMs: 120,
    totalMs: 420,
    searchMs: 0,
    cached: false,
    ok: true,
  });
  recordRequestTelemetry({
    route: '/api/chat',
    mode: 'google_grounded',
    model: 'gemini-4-hydrogen',
    ttftMs: 240,
    totalMs: 900,
    searchMs: 310,
    cached: true,
    ok: true,
  });
  recordErrorTelemetry({
    route: '/api/research',
    code: 'UPSTREAM_ERROR',
    message: 'Simulated transient timeout',
  });

  const snap = getTelemetrySnapshot('gemini-4-hydrogen', 'LOW');
  assert.equal(snap.requestsTotal, 2);
  assert.equal(snap.cachedHits, 1);
  assert.equal(snap.groundingCalls, 1);
  assert.equal(snap.avgTtftMs, 180);
  assert.equal(snap.avgTotalMs, 660);
  assert.equal(snap.avgSearchMs, 310);
  assert.equal(snap.recentErrors.length, 1);
  assert.equal(snap.recentErrors[0].code, 'UPSTREAM_ERROR');
  resetTelemetryForTest();
});
