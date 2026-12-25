import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createGameServer } from '../server/index.js';
import type { FastifyInstance } from 'fastify';
import type { GameDatabase } from '../server/db.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

describe('Neural Forge LAN Server & SQLite DB', () => {
  let app: FastifyInstance;
  let db: GameDatabase;
  let setPort: (nextPort: number) => void;
  let tmpDb: string;

  beforeEach(async () => {
    tmpDb = path.join(os.tmpdir(), `nf-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
    const created = await createGameServer({ port: 0, dbPath: tmpDb, staticDir: path.join(os.tmpdir(), 'missing-dist') });
    app = created.app;
    db = created.db;
    setPort = created.setPort;
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    db.close();
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(tmpDb + suffix)) fs.unlinkSync(tmpDb + suffix);
    }
  });

  it('serves /api/health with QR data URL and LAN info', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.app).toBe('neural-forge-station-nexus');
    expect(body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(Array.isArray(body.lanUrls)).toBe(true);
    expect(body.pinRequired).toBe(false);
  });

  it('persists mission runs, Pareto data, unlocks, and xAPI export', async () => {
    const runRes = await app.inject({
      method: 'POST',
      url: '/api/runs',
      payload: {
        missionId: '1.1',
        worldId: 1,
        score: 92,
        x: 4.2,
        y: 128,
        z: 96,
        passed: true,
        deviceLabel: 'Test Phone',
        unlockModule: {
          id: 'mod-cache-profiler',
          name: 'L1/L2 Cache Profiler',
          summary: 'Tracks tensor locality and memory bandwidth.',
        },
      },
    });
    expect(runRes.statusCode).toBe(200);
    const runBody = runRes.json();
    expect(runBody.progress.status).toBe('mastered');
    expect(runBody.moduleUnlocked).toBe(true);

    const stateRes = await app.inject({ method: 'GET', url: '/api/state' });
    expect(stateRes.statusCode).toBe(200);
    const state = stateRes.json();
    expect(state.progress['1.1'].bestScore).toBe(92);
    expect(state.unlockedModules.length).toBe(1);
    expect(state.stationMasteryPct).toBeGreaterThan(0);

    const paretoRes = await app.inject({ method: 'GET', url: '/api/pareto/1.1' });
    expect(paretoRes.json().runs.length).toBe(1);

    const xapiRes = await app.inject({ method: 'GET', url: '/api/export/xapi' });
    expect(xapiRes.statusCode).toBe(200);
    expect(xapiRes.json().statements.length).toBeGreaterThan(0);
  });

  it('blocks external cross-origin mutating requests', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/settings',
      headers: { origin: 'https://evil.example.com', host: '192.168.1.5:3000' },
      payload: { muted: true },
    });
    expect(res.statusCode).toBe(403);
  });

  it('allows LAN origin mutating requests and updates settings', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/settings',
      headers: { origin: 'http://192.168.1.5:3000', host: '192.168.1.5:3000' },
      payload: { muted: true, reducedMotion: true, playerName: 'Faisal', guidedMode: false, onboardingDismissed: true },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().settings.muted).toBe(true);
    expect(res.json().settings.playerName).toBe('Faisal');
    expect(res.json().settings.guidedMode).toBe(false);
    expect(res.json().settings.onboardingDismissed).toBe(true);

    const stateRes = await app.inject({ method: 'GET', url: '/api/state' });
    expect(stateRes.json().settings.guidedMode).toBe(false);
    expect(stateRes.json().settings.onboardingDismissed).toBe(true);
  });

  it('enforces 6-digit PIN pairing when configured', async () => {
    const pinDb = path.join(os.tmpdir(), `nf-pin-${Date.now()}.sqlite`);
    const secured = await createGameServer({
      port: 0,
      pin: '482910',
      dbPath: pinDb,
      staticDir: path.join(os.tmpdir(), 'missing-dist'),
    });
    await secured.app.ready();

    try {
      const blocked = await secured.app.inject({ method: 'GET', url: '/api/state' });
      expect(blocked.statusCode).toBe(401);

      const badPin = await secured.app.inject({
        method: 'POST',
        url: '/api/pair',
        payload: { pin: '000000', deviceLabel: 'Phone' },
      });
      expect(badPin.statusCode).toBe(401);

      const okPin = await secured.app.inject({
        method: 'POST',
        url: '/api/pair',
        payload: { pin: '482910', deviceLabel: 'Phone' },
      });
      expect(okPin.statusCode).toBe(200);
      const cookie = okPin.cookies.find((c) => c.name === 'nf_session');
      expect(cookie).toBeTruthy();

      const allowed = await secured.app.inject({
        method: 'GET',
        url: '/api/state',
        cookies: { nf_session: cookie!.value },
      });
      expect(allowed.statusCode).toBe(200);
    } finally {
      await secured.app.close();
      secured.db.close();
      for (const suffix of ['', '-wal', '-shm']) {
        if (fs.existsSync(pinDb + suffix)) fs.unlinkSync(pinDb + suffix);
      }
    }
  });

  it('returns offline Socratic hint when no BYOK key is configured', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tutor',
      payload: {
        missionId: '1.2',
        question: 'Why does it oscillate?',
        hints: ['Try lowering learning rate eta below 0.3.'],
        tier: 0,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().mode).toBe('offline-socratic');
    expect(res.json().reply).toContain('learning rate');
  });

  it('updates /api/health port and LAN URLs dynamically via setPort', async () => {
    setPort(3012);
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.port).toBe(3012);
    expect(body.primaryUrl).toMatch(/:3012$/);
    expect(body.lanUrls.every((u: string) => u.endsWith(':3012'))).toBe(true);
  });

  it('persists Hall of Fame arcade scores sorted descending and rejects implausible spikes', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/arcade/scores',
      payload: { modeId: 'it-specialist-sim', alias: 'Cheater', score: 999999, comboMax: 1, durationSec: 2 },
    });
    expect(bad.statusCode).toBe(400);

    const s1 = await app.inject({
      method: 'POST',
      url: '/api/arcade/scores',
      payload: { modeId: 'it-specialist-sim', alias: 'Faisal', score: 2400, comboMax: 3, durationSec: 18, deviceLabel: 'PC' },
    });
    expect(s1.statusCode).toBe(200);
    expect(s1.json().rank).toBe(1);

    const s2 = await app.inject({
      method: 'POST',
      url: '/api/arcade/scores',
      payload: { modeId: 'it-specialist-sim', alias: 'Nexus', score: 3600, comboMax: 5, durationSec: 22, deviceLabel: 'Phone' },
    });
    expect(s2.statusCode).toBe(200);
    expect(s2.json().rank).toBe(1);

    const board = await app.inject({ method: 'GET', url: '/api/arcade/leaderboard?mode=it-specialist-sim&limit=50' });
    expect(board.statusCode).toBe(200);
    const entries = board.json().entries;
    expect(entries).toHaveLength(2);
    expect(entries[0].alias).toBe('Nexus');
    expect(entries[1].alias).toBe('Faisal');
  });

  it('persists practical mission completions idempotently and exposes them in /api/state', async () => {
    const first = await app.inject({
      method: 'POST',
      url: '/api/practical/complete',
      payload: {
        taskId: 'it-t1',
        modeId: 'it-specialist-sim',
        xpEarned: 450,
        tokensEarned: 160,
        rewardBadge: 'Patch Panel Pro',
      },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().newlyCompleted).toBe(true);
    expect(first.json().completions).toHaveLength(1);

    const dup = await app.inject({
      method: 'POST',
      url: '/api/practical/complete',
      payload: {
        taskId: 'it-t1',
        modeId: 'it-specialist-sim',
        xpEarned: 450,
        tokensEarned: 160,
        rewardBadge: 'Patch Panel Pro',
      },
    });
    expect(dup.statusCode).toBe(200);
    expect(dup.json().newlyCompleted).toBe(false);
    expect(dup.json().completions).toHaveLength(1);

    const stateRes = await app.inject({ method: 'GET', url: '/api/state' });
    expect(stateRes.statusCode).toBe(200);
    const comps = stateRes.json().practicalCompletions;
    expect(comps).toHaveLength(1);
    expect(comps[0].taskId).toBe('it-t1');
    expect(comps[0].rewardBadge).toBe('Patch Panel Pro');
  });
});
