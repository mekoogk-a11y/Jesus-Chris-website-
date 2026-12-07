import crypto from 'crypto';
import type {
  ChatMode,
  TelemetryErrorRecord,
  TelemetryRequestRecord,
  TelemetrySnapshot,
} from '../types/eissa.ts';

interface InternalTelemetryState {
  requestsTotal: number;
  failedRequests: number;
  cachedHits: number;
  groundingCalls: number;
  ttftSamples: number[];
  totalSamples: number[];
  searchSamples: number[];
  recentErrors: TelemetryErrorRecord[];
  recentRequests: TelemetryRequestRecord[];
}

const state: InternalTelemetryState = {
  requestsTotal: 0,
  failedRequests: 0,
  cachedHits: 0,
  groundingCalls: 0,
  ttftSamples: [],
  totalSamples: [],
  searchSamples: [],
  recentErrors: [],
  recentRequests: [],
};

function pushBounded<T>(arr: T[], item: T, max: number): void {
  arr.unshift(item);
  if (arr.length > max) {
    arr.length = max;
  }
}

function avg(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sum = samples.reduce((acc, n) => acc + n, 0);
  return Math.round(sum / samples.length);
}

export function recordRequestTelemetry(params: {
  route: string;
  mode: ChatMode;
  model: string;
  ttftMs: number;
  totalMs: number;
  searchMs?: number;
  cached?: boolean;
  ok: boolean;
}): void {
  state.requestsTotal += 1;
  if (!params.ok) state.failedRequests += 1;
  if (params.cached) state.cachedHits += 1;
  if (params.mode === 'google_grounded') state.groundingCalls += 1;

  if (params.ttftMs > 0) pushBounded(state.ttftSamples, params.ttftMs, 100);
  if (params.totalMs > 0) pushBounded(state.totalSamples, params.totalMs, 100);
  if (params.searchMs && params.searchMs > 0) pushBounded(state.searchSamples, params.searchMs, 100);

  pushBounded(
    state.recentRequests,
    {
      id: crypto.randomUUID(),
      route: params.route,
      mode: params.mode,
      model: params.model,
      ttftMs: Math.round(params.ttftMs),
      totalMs: Math.round(params.totalMs),
      searchMs: Math.round(params.searchMs ?? 0),
      cached: Boolean(params.cached),
      ok: params.ok,
      timestamp: new Date().toISOString(),
    },
    30
  );
}

export function recordErrorTelemetry(params: {
  route: string;
  code: string;
  message: string;
}): void {
  pushBounded(
    state.recentErrors,
    {
      id: crypto.randomUUID(),
      route: params.route,
      code: params.code,
      message: params.message.slice(0, 300),
      timestamp: new Date().toISOString(),
    },
    20
  );
}

export function getTelemetrySnapshot(activeModel: string, thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH'): TelemetrySnapshot {
  return {
    requestsTotal: state.requestsTotal,
    failedRequests: state.failedRequests,
    cachedHits: state.cachedHits,
    groundingCalls: state.groundingCalls,
    avgTtftMs: avg(state.ttftSamples),
    avgTotalMs: avg(state.totalSamples),
    avgSearchMs: avg(state.searchSamples),
    activeModel,
    thinkingLevel,
    recentErrors: [...state.recentErrors],
    recentRequests: [...state.recentRequests],
  };
}

export function resetTelemetryForTest(): void {
  state.requestsTotal = 0;
  state.failedRequests = 0;
  state.cachedHits = 0;
  state.groundingCalls = 0;
  state.ttftSamples = [];
  state.totalSamples = [];
  state.searchSamples = [];
  state.recentErrors = [];
  state.recentRequests = [];
}
