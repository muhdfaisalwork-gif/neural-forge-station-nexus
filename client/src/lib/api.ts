import type {
  ArcadeModeId,
  ArcadeScoreRecord,
  EcdEvent,
  FsrsCardState,
  GameSettings,
  GameStateResponse,
  HallOfFameResponse,
  HealthResponse,
  MissionId,
  MissionProgress,
  PacingMode,
  ParetoRunRecord,
  PracticalCompletionRecord,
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
  getLeaderboard: (mode?: ArcadeModeId, limit = 50) => {
    const params = new URLSearchParams();
    if (mode) params.set('mode', mode);
    params.set('limit', String(limit));
    return requestJson<HallOfFameResponse>(`/api/arcade/leaderboard?${params.toString()}`);
  },
  submitArcadeScore: (payload: {
    modeId: ArcadeModeId;
    alias: string;
    score: number;
    comboMax: number;
    durationSec: number;
    pacingMode: PacingMode;
    deviceLabel: string;
  }) =>
    requestJson<{ ok: boolean; id: number; rank: number; record: ArcadeScoreRecord }>('/api/arcade/scores', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  completePracticalMission: (payload: {
    taskId: string;
    modeId: ArcadeModeId;
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }) =>
    requestJson<{ ok: boolean; newlyCompleted: boolean; completions: PracticalCompletionRecord[] }>(
      '/api/practical/complete',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
};
