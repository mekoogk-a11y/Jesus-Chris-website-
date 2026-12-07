import fs from 'fs';
import path from 'path';
import type { IntegrationStatus } from '../../types/knowledge.ts';
import { getGeminiIntegrationStatus, verifyGeminiLive } from '../ai/gemini.ts';
import { verifyPostgresHealth } from './postgres.ts';
import { getAuthIntegrationStatus } from './auth.ts';

export function getFirebaseIntegrationStatus(): IntegrationStatus {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (parsed.projectId && parsed.firestoreDatabaseId && parsed.projectId !== 'remixed-project-id') {
        return {
          id: 'firebase',
          name: 'Firebase Firestore & Google Auth',
          envVar: 'firebase-applet-config.json',
          configured: true,
          connected: true,
          status: 'connected',
          message: `Provisioned project "${parsed.projectId}" (DB: ${parsed.firestoreDatabaseId}).`,
          checkedAt: new Date().toISOString(),
        };
      }
    }
  } catch {
    // ignore parse error
  }
  return {
    id: 'firebase',
    name: 'Firebase Firestore & Google Auth',
    envVar: 'firebase-applet-config.json',
    configured: false,
    connected: false,
    status: 'unconfigured',
    message: 'Firebase configuration file not found.',
    checkedAt: new Date().toISOString(),
  };
}

export function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('::ffff:') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function probeHttpsEndpoint(url: string, headers: Record<string, string>): Promise<{ ok: boolean; status?: number; note: string }> {
  if (!isSafeHttpsUrl(url)) {
    return { ok: false, note: 'Rejected non-public or non-HTTPS endpoint URL.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers,
      redirect: 'error',
      signal: controller.signal,
    });
    if (res.status === 405) {
      const getRes = await fetch(url, {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: controller.signal,
      });
      return {
        ok: getRes.ok || getRes.status < 500,
        status: getRes.status,
        note: `HTTPS GET probe returned HTTP ${getRes.status}.`,
      };
    }
    return {
      ok: res.ok || res.status < 500,
      status: res.status,
      note: `HTTPS HEAD probe returned HTTP ${res.status}.`,
    };
  } catch (err: unknown) {
    const reason = err instanceof Error && err.name === 'AbortError' ? 'Timed out after 5s' : 'Network probe failed';
    return { ok: false, note: reason };
  } finally {
    clearTimeout(timer);
  }
}

export function getSearchIntegrationStatus(): IntegrationStatus {
  const key = process.env.SEARCH_API_KEY?.trim();
  const endpoint = process.env.SEARCH_API_ENDPOINT?.trim();
  const configured = Boolean(key && key.length > 8);

  if (!configured) {
    return {
      id: 'search',
      name: 'Licensed Scientific Search API',
      envVar: 'SEARCH_API_KEY',
      configured: false,
      connected: false,
      status: 'unconfigured',
      message: 'SEARCH_API_KEY is not configured. External scholarly search awaits licensed API credentials.',
      checkedAt: new Date().toISOString(),
    };
  }

  if (endpoint && !isSafeHttpsUrl(endpoint)) {
    return {
      id: 'search',
      name: 'Licensed Scientific Search API',
      envVar: 'SEARCH_API_KEY',
      configured: true,
      connected: false,
      status: 'error',
      message: 'SEARCH_API_ENDPOINT must be a valid public HTTPS endpoint.',
      checkedAt: new Date().toISOString(),
    };
  }

  return {
    id: 'search',
    name: 'Licensed Scientific Search API',
    envVar: 'SEARCH_API_KEY',
    configured: true,
    connected: Boolean(endpoint),
    status: endpoint ? 'connected' : 'unconfigured',
    message: endpoint
      ? 'SEARCH_API_KEY and HTTPS SEARCH_API_ENDPOINT configured.'
      : 'SEARCH_API_KEY present; set SEARCH_API_ENDPOINT to enable live academic lookups.',
    checkedAt: new Date().toISOString(),
  };
}

export function getVectorIntegrationStatus(): IntegrationStatus {
  const url = process.env.VECTOR_DB_URL?.trim();
  const key = process.env.VECTOR_DB_API_KEY?.trim();
  const configured = Boolean(url && isSafeHttpsUrl(url) && key);

  return {
    id: 'vector',
    name: 'Semantic Vector Database',
    envVar: 'VECTOR_DB_URL',
    configured,
    connected: configured,
    status: configured ? 'connected' : 'local_fallback',
    message: configured
      ? 'External Vector Database configured over HTTPS.'
      : 'External Vector DB unconfigured; using built-in Arabic/multilingual cross-lingual semantic index.',
    checkedAt: new Date().toISOString(),
  };
}

export function getStorageIntegrationStatus(): IntegrationStatus {
  const key = process.env.STORAGE_API_KEY?.trim();
  const bucket = process.env.STORAGE_BUCKET?.trim();
  const configured = Boolean(key && key.length > 8 && bucket);

  return {
    id: 'storage',
    name: 'Secure Object Storage',
    envVar: 'STORAGE_API_KEY',
    configured,
    connected: configured,
    status: configured ? 'connected' : 'unconfigured',
    message: configured
      ? `Storage credentials configured for bucket "${bucket}".`
      : 'STORAGE_API_KEY / STORAGE_BUCKET not configured. File uploads remain disabled until connected.',
    checkedAt: new Date().toISOString(),
  };
}

export async function collectAllIntegrationStatuses(): Promise<IntegrationStatus[]> {
  const [pgStatus] = await Promise.all([verifyPostgresHealth()]);
  return [
    getGeminiIntegrationStatus(),
    getFirebaseIntegrationStatus(),
    pgStatus,
    getAuthIntegrationStatus(),
    getSearchIntegrationStatus(),
    getVectorIntegrationStatus(),
    getStorageIntegrationStatus(),
  ];
}

export async function verifyLiveIntegrations(): Promise<IntegrationStatus[]> {
  const searchBase = getSearchIntegrationStatus();
  const vectorBase = getVectorIntegrationStatus();

  const searchEndpoint = process.env.SEARCH_API_ENDPOINT?.trim();
  const searchKey = process.env.SEARCH_API_KEY?.trim();
  const vectorUrl = process.env.VECTOR_DB_URL?.trim();
  const vectorKey = process.env.VECTOR_DB_API_KEY?.trim();

  const [geminiStatus, pgStatus, searchProbe, vectorProbe] = await Promise.all([
    verifyGeminiLive(),
    verifyPostgresHealth(),
    searchBase.configured && searchEndpoint && searchKey && isSafeHttpsUrl(searchEndpoint)
      ? probeHttpsEndpoint(searchEndpoint, { Authorization: `Bearer ${searchKey}` })
      : Promise.resolve(null),
    vectorBase.configured && vectorUrl && vectorKey && isSafeHttpsUrl(vectorUrl)
      ? probeHttpsEndpoint(vectorUrl, { 'Api-Key': vectorKey })
      : Promise.resolve(null),
  ]);

  const finalSearch: IntegrationStatus = searchProbe
    ? {
        ...searchBase,
        connected: searchProbe.ok,
        status: searchProbe.ok ? 'connected' : 'error',
        message: searchProbe.note,
        checkedAt: new Date().toISOString(),
      }
    : searchBase;

  const finalVector: IntegrationStatus = vectorProbe
    ? {
        ...vectorBase,
        connected: vectorProbe.ok,
        status: vectorProbe.ok ? 'connected' : 'error',
        message: vectorProbe.note,
        checkedAt: new Date().toISOString(),
      }
    : vectorBase;

  return [
    geminiStatus,
    getFirebaseIntegrationStatus(),
    pgStatus,
    getAuthIntegrationStatus(),
    finalSearch,
    finalVector,
    getStorageIntegrationStatus(),
  ];
}
