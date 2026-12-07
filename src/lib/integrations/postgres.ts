import { Pool } from 'pg';
import type { IntegrationStatus } from '../../types/knowledge.ts';

declare global {
  var _isaPgPool: Pool | undefined;
}

export function isPostgresConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith('postgres://') || url.startsWith('postgresql://')));
}

export function getPostgresPool(): Pool | null {
  if (!isPostgresConfigured()) return null;
  if (!global._isaPgPool) {
    global._isaPgPool = new Pool({
      connectionString: process.env.DATABASE_URL!.trim(),
      max: 8,
      connectionTimeoutMillis: 8000,
    });
    global._isaPgPool.on('error', (err) => {
      console.error('PostgreSQL pool idle error:', err.message);
    });
  }
  return global._isaPgPool;
}

export async function verifyPostgresHealth(): Promise<IntegrationStatus> {
  const configured = isPostgresConfigured();
  if (!configured) {
    return {
      id: 'postgres',
      name: 'PostgreSQL Database',
      envVar: 'DATABASE_URL',
      configured: false,
      connected: false,
      status: 'unconfigured',
      message: 'DATABASE_URL is not configured. Using local structured knowledge repository until PostgreSQL is connected.',
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const pool = getPostgresPool()!;
    await pool.query('SELECT 1');
    return {
      id: 'postgres',
      name: 'PostgreSQL Database',
      envVar: 'DATABASE_URL',
      configured: true,
      connected: true,
      status: 'connected',
      message: 'PostgreSQL connection verified via SELECT 1.',
      checkedAt: new Date().toISOString(),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    return {
      id: 'postgres',
      name: 'PostgreSQL Database',
      envVar: 'DATABASE_URL',
      configured: true,
      connected: false,
      status: 'error',
      message: `PostgreSQL verification failed: ${msg}`,
      checkedAt: new Date().toISOString(),
    };
  }
}

export async function ensurePostgresSchema(): Promise<boolean> {
  const pool = getPostgresPool();
  if (!pool) return false;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS isa_users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS isa_knowledge_entries (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS isa_bookmarks (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        entry_id TEXT NOT NULL,
        note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS isa_chat_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        query TEXT NOT NULL,
        language TEXT NOT NULL,
        response JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    return true;
  } catch (err) {
    console.error('Failed to ensure PostgreSQL schema:', err instanceof Error ? err.message : err);
    return false;
  }
}
