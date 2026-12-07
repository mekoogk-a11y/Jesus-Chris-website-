import crypto from 'crypto';
import type { IntegrationStatus, PublicUser, UserRole } from '../../types/knowledge.ts';
import type { StoredUserRecord } from './localStore.ts';

let ephemeralSecret: string | null = null;

function getAuthSecret(): { secret: string; fromEnv: boolean } {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return { secret: envSecret, fromEnv: true };
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return { secret: ephemeralSecret, fromEnv: false };
}

export function getAuthIntegrationStatus(): IntegrationStatus {
  const { fromEnv } = getAuthSecret();
  return {
    id: 'auth',
    name: 'Authentication & RBAC Sessions',
    envVar: 'AUTH_SECRET',
    configured: fromEnv,
    connected: true,
    status: fromEnv ? 'connected' : 'local_fallback',
    message: fromEnv
      ? 'AUTH_SECRET configured via server environment; HMAC-SHA256 bearer sessions active.'
      : 'AUTH_SECRET is not set in env; using ephemeral server-memory signing key for local preview.',
    checkedAt: new Date().toISOString(),
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function verifyBootstrapPasscode(candidate?: string): { allowed: boolean; requiresEnvPasscode: boolean } {
  const configuredPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  if (!configuredPasscode) {
    return { allowed: true, requiresEnvPasscode: false };
  }
  if (!candidate) {
    return { allowed: false, requiresEnvPasscode: true };
  }
  const a = Buffer.from(candidate);
  const b = Buffer.from(configuredPasscode);
  if (a.length !== b.length) return { allowed: false, requiresEnvPasscode: true };
  return { allowed: crypto.timingSafeEqual(a, b), requiresEnvPasscode: true };
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signAuthToken(user: StoredUserRecord): string {
  const { secret } = getAuthSecret();
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const { secret } = getAuthSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicUser(user: StoredUserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}
