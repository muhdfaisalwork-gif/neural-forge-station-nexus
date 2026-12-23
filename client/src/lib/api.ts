import type {
  EcdEvent,
  FsrsCardState,
  GameSettings,
  GameStateResponse,
  HealthResponse,
  MissionId,
  MissionProgress,
  ParetoRunRecord,
} from '@shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error((body as { error?: string }).error ?? `HTTP ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => requestJson<HealthResponse>('/api/health', { cache: 'no-store' }),
  pair: (pin: string, deviceLabel: string) =>
    requestJson<{ ok: boolean; paired: boolean }>('/api/pair', {
      method: 'POST',
      body: JSON.stringify({ pin, deviceLabel }),
    }),
  getState: () => requestJson<GameStateResponse>('/api/state'),
  updateSettings: (patch: Partial<GameSettings>) =>
    requestJson<{ settings: GameSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  recordRun: (payload: {
    missionId: MissionId;
    worldId: number;
    score: number;
    x: number;
    y: number;
    z: number;
    passed: boolean;
    deviceLabel: string;
    unlockModule?: { id: string; name: string; summary: string };
  }) =>
    requestJson<{ runId: number; progress: MissionProgress; moduleUnlocked: boolean }>('/api/runs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPareto: (missionId: MissionId) =>
    requestJson<{ missionId: MissionId; runs: ParetoRunRecord[] }>(`/api/pareto/${missionId}`),
  getFsrs: () => requestJson<{ cards: FsrsCardState[] }>('/api/fsrs'),
  reviewFsrs: (payload: {
    cardId: string;
    rating: 'again' | 'hard' | 'good' | 'easy';
    correct: boolean;
    due: string;
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reps: number;
    lapses: number;
    state: number;
  }) =>
    requestJson<{ card: FsrsCardState }>('/api/fsrs/review', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logEvent: (ev: EcdEvent) =>
    requestJson<{ ok: boolean }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(ev),
    }),
  tutor: (payload: { missionId: string; question: string; hints: string[]; tier: number }) =>
    requestJson<{ mode: string; reply: string }>('/api/tutor', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
