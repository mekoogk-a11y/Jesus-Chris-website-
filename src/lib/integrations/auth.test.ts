import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  verifyAuthToken,
  verifyBootstrapPasscode,
} from './auth.ts';
import { getSearchIntegrationStatus, getStorageIntegrationStatus, isSafeHttpsUrl } from './services.ts';
import { isGeminiConfigured } from '../ai/gemini.ts';

test('scrypt password hashing verifies matching password and rejects wrong password', () => {
  const hash = hashPassword('StrongScholarPass!2026');
  assert.equal(verifyPassword('StrongScholarPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('HMAC-SHA256 bearer tokens verify cleanly and reject tampered tokens', () => {
  const token = signAuthToken({
    id: 'user-1',
    name: 'Scholar Admin',
    email: 'admin@example.com',
    passwordHash: 'x:y',
    role: 'admin',
    createdAt: '2026-01-01T00:00:00Z',
  });

  const payload = verifyAuthToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'user-1');
  assert.equal(payload.role, 'admin');

  const tampered = `${token.slice(0, -3)}xxx`;
  assert.equal(verifyAuthToken(tampered), null);
});

test('Bootstrap passcode verification enforces configured env secret', () => {
  const prev = process.env.ADMIN_BOOTSTRAP_PASSCODE;
  process.env.ADMIN_BOOTSTRAP_PASSCODE = 'SecretCode99';
  assert.equal(verifyBootstrapPasscode('SecretCode99').allowed, true);
  assert.equal(verifyBootstrapPasscode('WrongCode').allowed, false);
  if (prev === undefined) delete process.env.ADMIN_BOOTSTRAP_PASSCODE;
  else process.env.ADMIN_BOOTSTRAP_PASSCODE = prev;
});

test('Integration status checks never report unconfigured services as connected', () => {
  const prevSearch = process.env.SEARCH_API_KEY;
  const prevStorage = process.env.STORAGE_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;

  delete process.env.SEARCH_API_KEY;
  delete process.env.STORAGE_API_KEY;
  process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';

  assert.equal(getSearchIntegrationStatus().connected, false);
  assert.equal(getStorageIntegrationStatus().connected, false);
  assert.equal(isGeminiConfigured(), false);

  if (prevSearch !== undefined) process.env.SEARCH_API_KEY = prevSearch;
  if (prevStorage !== undefined) process.env.STORAGE_API_KEY = prevStorage;
  if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
  else delete process.env.GEMINI_API_KEY;
});

test('SSRF URL validator allows public HTTPS endpoints and blocks private/HTTP targets', () => {
  assert.equal(isSafeHttpsUrl('https://api.example.com/v1/search'), true);
  assert.equal(isSafeHttpsUrl('http://api.example.com/v1/search'), false);
  assert.equal(isSafeHttpsUrl('https://localhost:3000/test'), false);
  assert.equal(isSafeHttpsUrl('https://127.0.0.1/test'), false);
  assert.equal(isSafeHttpsUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeHttpsUrl('https://10.0.0.5/internal'), false);
  assert.equal(isSafeHttpsUrl('https://172.16.0.10/internal'), false);
  assert.equal(isSafeHttpsUrl('https://[::1]/internal'), false);
});
