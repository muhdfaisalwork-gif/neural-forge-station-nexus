import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ArcadeModeId,
  ArcadeScoreRecord,
  EcdEvent,
  FsrsCardState,
  GameSettings,
  MissionId,
  MissionProgress,
  PacingMode,
  ParetoRunRecord,
  PracticalCompletionRecord,
  UnlockedModule,
} from '../shared/types.js';

export const DEFAULT_SETTINGS: GameSettings = {
  playerName: 'Architect',
  masterVolume: 0.75,
  sfxVolume: 0.8,
  ambienceVolume: 0.35,
  muted: false,
  reducedMotion: false,
  disableShake: false,
  liteVerifier: false,
  tutorEnabled: false,
  tutorEndpoint: '',
  tutorModel: '',
  guidedMode: true,
  onboardingDismissed: false,
  pacingMode: 'cozy',
  textScale: 100,
};

const SEED_FSRS_CARDS: Omit<FsrsCardState, 'due' | 'stability' | 'difficulty' | 'elapsedDays' | 'scheduledDays' | 'reps' | 'lapses' | 'state' | 'lastReview'>[] = [
  {
    id: 'pager-rls-cache',
    worldId: 1,
    title: 'Multi-Tenant RLS Performance',
    prompt: 'A CRM query slowed 8x after enabling Row-Level Security. Which policy pattern avoids per-row auth.uid() re-evaluation?',
    answer: 'Wrap auth.uid() in a scalar subquery: tenant_id = (select auth.uid())',
    options: [
      'Wrap auth.uid() in a scalar subquery: (select auth.uid())',
      'Disable RLS on read replicas',
      'Move tenant filtering into client React state',
      'Use SELECT * with ORDER BY created_at',
    ],
    correctIndex: 0,
    explanation: 'Caching (select auth.uid()) lets the planner evaluate the identity once per query (initPlan) instead of once per row while keeping tenant isolation strict.',
  },
  {
    id: 'pager-leakage',
    worldId: 2,
    title: 'Fraud Classifier Suspiciously High Accuracy',
    prompt: 'A 2% fraud-rate model reports 98% validation accuracy but misses every fraudulent charge. What happened?',
    answer: 'Accuracy rewards predicting the majority class; evaluate PR-AUC and check for leakage.',
    options: [
      'Increase learning rate by 100x',
      'The model predicts all-negative; switch to PR-AUC and audit train/test splits',
      'Delete half the legitimate training rows permanently',
      'Fit StandardScaler on the full dataset before splitting',
    ],
    correctIndex: 1,
    explanation: 'With 2% positives, predicting all 0s achieves 98% accuracy. Always use PR-AUC / F1 and fit preprocessors strictly inside each training fold.',
  },
  {
    id: 'pager-kv-cache',
    worldId: 3,
    title: 'Long-Context Decode OOM',
    prompt: 'Serving 32 concurrent 16K-token chats blows VRAM during decode even though weights fit easily. Best fix?',
    answer: 'Enable GQA/KV-cache quantization plus PagedAttention block allocation.',
    options: [
      'Disable causal masking',
      'Use PagedAttention + KV-cache compression/quantization (and GQA models)',
      'Increase temperature to 1.8',
      'Duplicate model weights per request',
    ],
    correctIndex: 1,
    explanation: 'KV cache scales linearly with batch × sequence length × layers × heads. PagedAttention eliminates contiguous fragmentation while GQA/quantization shrinks KV bytes.',
  },
  {
    id: 'pager-rrf',
    worldId: 4,
    title: 'RAG Misses Exact Error Codes',
    prompt: 'Dense embeddings answer conceptual questions well, yet miss "ERR_CONN_4091". What is the cleanest architectural fix?',
    answer: 'Fuse BM25 lexical search with dense vector search via Reciprocal Rank Fusion (RRF).',
    options: [
      'Lower chunk overlap to 0',
      'Fuse BM25 lexical + dense cosine rankings using Reciprocal Rank Fusion',
      'Set top_k = 1 to reduce noise',
      'Replace vector search with random sampling',
    ],
    correctIndex: 1,
    explanation: 'Exact identifiers and rare SKUs shine in lexical BM25 while paraphrases shine in dense embeddings. RRF merges ranks cleanly without fragile score scaling.',
  },
  {
    id: 'pager-mcp-schema',
    worldId: 5,
    title: 'MCP Tool Argument Injection',
    prompt: 'A peer agent passed an unexpected "override_role": "admin" field to a tool handler. Which schema guard stops it at the boundary?',
    answer: 'Enforce strict JSON Schema with additionalProperties: false and server-side ownership checks.',
    options: [
      'Trust the LLM system prompt alone',
      'Enforce strict schema (additionalProperties: false) + server-side authz',
      'Log the extra field and execute anyway',
      'Use JavaScript eval() to sanitize the JSON',
    ],
    correctIndex: 1,
    explanation: 'Prompt instructions are advisory, not security boundaries. Always validate inputs strictly with additionalProperties: false and re-verify authorization server-side.',
  },
  {
    id: 'pager-rule-of-two',
    worldId: 6,
    title: 'Indirect Prompt Injection Containment',
    prompt: 'An autonomous agent reads untrusted web pages, holds private inbox tokens, and can call external webhooks. What violates Meta\'s Rule of Two?',
    answer: 'Combining all three: untrusted input, sensitive access, and external state-changing action.',
    options: [
      'Running on TypeScript instead of Rust',
      'Giving one turn untrusted input + private data + external side effects without a gate',
      'Using temperature 0.2',
      'Caching static assets in memory',
    ],
    correctIndex: 1,
    explanation: 'Limit any single agent context to at most two of the three risky properties (untrusted input, sensitive data, external side effects), or require explicit human approval.',
  },
];

export class GameDatabase {
  public readonly db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        device_label TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mission_progress (
        mission_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        best_score REAL NOT NULL DEFAULT 0,
        best_x REAL,
        best_y REAL,
        best_z REAL,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_cleared_at TEXT,
        hints_used INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS pareto_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mission_id TEXT NOT NULL,
        score REAL NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        z REAL NOT NULL,
        passed INTEGER NOT NULL,
        device_label TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_pareto_mission ON pareto_runs(mission_id);

      CREATE TABLE IF NOT EXISTS unlocked_modules (
        id TEXT PRIMARY KEY,
        world_id INTEGER NOT NULL,
        mission_id TEXT NOT NULL,
        name TEXT NOT NULL,
        summary TEXT NOT NULL,
        unlocked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fsrs_cards (
        id TEXT PRIMARY KEY,
        world_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        prompt TEXT NOT NULL,
        answer TEXT NOT NULL,
        options_json TEXT NOT NULL,
        correct_index INTEGER NOT NULL,
        explanation TEXT NOT NULL,
        due TEXT NOT NULL,
        stability REAL NOT NULL DEFAULT 0,
        difficulty REAL NOT NULL DEFAULT 0,
        elapsed_days REAL NOT NULL DEFAULT 0,
        scheduled_days REAL NOT NULL DEFAULT 0,
        reps INTEGER NOT NULL DEFAULT 0,
        lapses INTEGER NOT NULL DEFAULT 0,
        state INTEGER NOT NULL DEFAULT 0,
        last_review TEXT
      );

      CREATE TABLE IF NOT EXISTS ecd_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_type TEXT NOT NULL,
        mission_id TEXT,
        world_id INTEGER,
        competency TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        timestamp TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS hall_of_fame (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mode_id TEXT NOT NULL,
        alias TEXT NOT NULL,
        score INTEGER NOT NULL,
        combo_max INTEGER NOT NULL DEFAULT 1,
        duration_sec INTEGER NOT NULL DEFAULT 1,
        pacing_mode TEXT NOT NULL DEFAULT 'arcade',
        device_label TEXT NOT NULL DEFAULT 'Browser',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_hof_mode_score ON hall_of_fame(mode_id, score DESC);

      CREATE TABLE IF NOT EXISTS practical_completions (
        task_id TEXT PRIMARY KEY,
        mode_id TEXT NOT NULL,
        xp_earned INTEGER NOT NULL,
        tokens_earned INTEGER NOT NULL,
        reward_badge TEXT NOT NULL,
        completed_at TEXT NOT NULL
      );
    `);

    const now = new Date().toISOString();
    const existingProfile = this.db.prepare('SELECT id FROM profiles WHERE id = ?').get('local-default');
    if (!existingProfile) {
      this.db
        .prepare('INSERT INTO profiles (id, display_name, created_at) VALUES (?, ?, ?)')
        .run('local-default', 'Architect', now);
    }

    const existingSettings = this.db.prepare('SELECT key FROM settings WHERE key = ?').get('game');
    if (!existingSettings) {
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run('game', JSON.stringify(DEFAULT_SETTINGS));
    }

    const insertCard = this.db.prepare(`
      INSERT OR IGNORE INTO fsrs_cards
        (id, world_id, title, prompt, answer, options_json, correct_index, explanation, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, 0, NULL)
    `);
    for (const c of SEED_FSRS_CARDS) {
      insertCard.run(
        c.id,
        c.worldId,
        c.title,
        c.prompt,
        c.answer,
        JSON.stringify(c.options),
        c.correctIndex,
        c.explanation,
        now,
      );
    }
  }

  public saveSession(tokenHash: string, deviceLabel: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO sessions (token_hash, device_label, created_at) VALUES (?, ?, ?)')
      .run(tokenHash, deviceLabel.slice(0, 80), new Date().toISOString());
  }

  public hasSession(tokenHash: string): boolean {
    const row = this.db.prepare('SELECT token_hash FROM sessions WHERE token_hash = ?').get(tokenHash);
    return Boolean(row);
  }

  public getProfile(): { id: string; displayName: string; createdAt: string } {
    const row = this.db
      .prepare('SELECT id, display_name, created_at FROM profiles WHERE id = ?')
      .get('local-default') as { id: string; display_name: string; created_at: string };
    return {
      id: row.id,
      displayName: row.display_name,
      createdAt: row.created_at,
    };
  }

  public getSettings(): GameSettings {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get('game') as { value: string } | undefined;
    if (!row) return { ...DEFAULT_SETTINGS };
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    const merged = { ...this.getSettings(), ...patch };
    this.db
      .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      .run('game', JSON.stringify(merged));
    if (patch.playerName) {
      this.db
        .prepare('UPDATE profiles SET display_name = ? WHERE id = ?')
        .run(patch.playerName.slice(0, 40), 'local-default');
    }
    return merged;
  }

  public getAllProgress(): Record<string, MissionProgress> {
    const rows = this.db
      .prepare('SELECT * FROM mission_progress')
      .all() as {
      mission_id: MissionId;
      status: MissionProgress['status'];
      best_score: number;
      best_x: number | null;
      best_y: number | null;
      best_z: number | null;
      attempts: number;
      last_cleared_at: string | null;
      hints_used: number;
    }[];
    const map: Record<string, MissionProgress> = {};
    for (const r of rows) {
      map[r.mission_id] = {
        missionId: r.mission_id,
        status: r.status,
        bestScore: r.best_score,
        bestMetrics:
          r.best_x !== null && r.best_y !== null && r.best_z !== null
            ? { x: r.best_x, y: r.best_y, z: r.best_z }
            : null,
        attempts: r.attempts,
        lastClearedAt: r.last_cleared_at,
        hintsUsed: r.hints_used,
      };
    }
    return map;
  }

  public recordRun(input: {
    missionId: MissionId;
    worldId: number;
    score: number;
    x: number;
    y: number;
    z: number;
    passed: boolean;
    deviceLabel: string;
    unlockModule?: { id: string; name: string; summary: string };
  }): { runId: number; progress: MissionProgress; moduleUnlocked: boolean } {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        'INSERT INTO pareto_runs (mission_id, score, x, y, z, passed, device_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        input.missionId,
        input.score,
        input.x,
        input.y,
        input.z,
        input.passed ? 1 : 0,
        input.deviceLabel.slice(0, 60),
        now,
      );

    const existing = this.db
      .prepare('SELECT * FROM mission_progress WHERE mission_id = ?')
      .get(input.missionId) as
      | {
          status: MissionProgress['status'];
          best_score: number;
          best_x: number | null;
          best_y: number | null;
          best_z: number | null;
          attempts: number;
          last_cleared_at: string | null;
          hints_used: number;
        }
      | undefined;

    const attempts = (existing?.attempts ?? 0) + 1;
    const isBetter = !existing || input.score >= existing.best_score;
    const bestScore = isBetter ? input.score : existing.best_score;
    const bestX = input.passed && (isBetter || existing?.best_x === null) ? input.x : existing?.best_x ?? null;
    const bestY = input.passed && (isBetter || existing?.best_y === null) ? input.y : existing?.best_y ?? null;
    const bestZ = input.passed && (isBetter || existing?.best_z === null) ? input.z : existing?.best_z ?? null;

    let status: MissionProgress['status'] = existing?.status ?? 'available';
    if (input.passed) {
      status = bestScore >= 85 ? 'mastered' : status === 'mastered' ? 'mastered' : 'cleared';
    }
    const lastClearedAt = input.passed ? now : existing?.last_cleared_at ?? null;
    const hintsUsed = existing?.hints_used ?? 0;

    this.db
      .prepare(`
        INSERT OR REPLACE INTO mission_progress
          (mission_id, status, best_score, best_x, best_y, best_z, attempts, last_cleared_at, hints_used)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(input.missionId, status, bestScore, bestX, bestY, bestZ, attempts, lastClearedAt, hintsUsed);

    let moduleUnlocked = false;
    if (input.passed && input.unlockModule) {
      const existsMod = this.db
        .prepare('SELECT id FROM unlocked_modules WHERE id = ?')
        .get(input.unlockModule.id);
      if (!existsMod) {
        this.db
          .prepare(
            'INSERT INTO unlocked_modules (id, world_id, mission_id, name, summary, unlocked_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            input.unlockModule.id,
            input.worldId,
            input.missionId,
            input.unlockModule.name,
            input.unlockModule.summary,
            now,
          );
        moduleUnlocked = true;
      }
    }

    return {
      runId: Number(res.lastInsertRowid),
      progress: {
        missionId: input.missionId,
        status,
        bestScore,
        bestMetrics: bestX !== null && bestY !== null && bestZ !== null ? { x: bestX, y: bestY, z: bestZ } : null,
        attempts,
        lastClearedAt,
        hintsUsed,
      },
      moduleUnlocked,
    };
  }

  public getParetoRuns(missionId: MissionId): ParetoRunRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM pareto_runs WHERE mission_id = ? ORDER BY created_at DESC LIMIT 60')
      .all(missionId) as {
      id: number;
      mission_id: MissionId;
      score: number;
      x: number;
      y: number;
      z: number;
      passed: number;
      device_label: string;
      created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      missionId: r.mission_id,
      score: r.score,
      x: r.x,
      y: r.y,
      z: r.z,
      passed: Boolean(r.passed),
      deviceLabel: r.device_label,
      createdAt: r.created_at,
    }));
  }

  public getUnlockedModules(): UnlockedModule[] {
    const rows = this.db
      .prepare('SELECT * FROM unlocked_modules ORDER BY world_id ASC, unlocked_at ASC')
      .all() as {
      id: string;
      world_id: number;
      mission_id: MissionId;
      name: string;
      summary: string;
      unlocked_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      worldId: r.world_id as UnlockedModule['worldId'],
      missionId: r.mission_id,
      name: r.name,
      summary: r.summary,
      unlockedAt: r.unlocked_at,
    }));
  }

  public getFsrsCards(): FsrsCardState[] {
    const rows = this.db.prepare('SELECT * FROM fsrs_cards ORDER BY world_id ASC, id ASC').all() as {
      id: string;
      world_id: number;
      title: string;
      prompt: string;
      answer: string;
      options_json: string;
      correct_index: number;
      explanation: string;
      due: string;
      stability: number;
      difficulty: number;
      elapsed_days: number;
      scheduled_days: number;
      reps: number;
      lapses: number;
      state: number;
      last_review: string | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      worldId: r.world_id as FsrsCardState['worldId'],
      title: r.title,
      prompt: r.prompt,
      answer: r.answer,
      options: JSON.parse(r.options_json) as string[],
      correctIndex: r.correct_index,
      explanation: r.explanation,
      due: r.due,
      stability: r.stability,
      difficulty: r.difficulty,
      elapsedDays: r.elapsed_days,
      scheduledDays: r.scheduled_days,
      reps: r.reps,
      lapses: r.lapses,
      state: r.state,
      lastReview: r.last_review,
    }));
  }

  public updateFsrsCard(
    id: string,
    patch: {
      due: string;
      stability: number;
      difficulty: number;
      elapsedDays: number;
      scheduledDays: number;
      reps: number;
      lapses: number;
      state: number;
      lastReview: string;
    },
  ): FsrsCardState | null {
    const exists = this.db.prepare('SELECT id FROM fsrs_cards WHERE id = ?').get(id);
    if (!exists) return null;
    this.db
      .prepare(`
        UPDATE fsrs_cards
        SET due = ?, stability = ?, difficulty = ?, elapsed_days = ?, scheduled_days = ?, reps = ?, lapses = ?, state = ?, last_review = ?
        WHERE id = ?
      `)
      .run(
        patch.due,
        patch.stability,
        patch.difficulty,
        patch.elapsedDays,
        patch.scheduledDays,
        patch.reps,
        patch.lapses,
        patch.state,
        patch.lastReview,
        id,
      );
    return this.getFsrsCards().find((c) => c.id === id) ?? null;
  }

  public logEvent(ev: EcdEvent): void {
    this.db
      .prepare(
        'INSERT INTO ecd_events (event_type, mission_id, world_id, competency, payload_json, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        ev.eventType,
        ev.missionId ?? null,
        ev.worldId ?? null,
        ev.competency.slice(0, 80),
        JSON.stringify(ev.payload ?? {}),
        ev.timestamp ?? new Date().toISOString(),
      );
    if (ev.eventType === 'HINT_OPENED' && ev.missionId) {
      this.db
        .prepare('UPDATE mission_progress SET hints_used = hints_used + 1 WHERE mission_id = ?')
        .run(ev.missionId);
    }
  }

  public exportXapiStatements(): Record<string, unknown>[] {
    const profile = this.getProfile();
    const rows = this.db
      .prepare('SELECT * FROM ecd_events ORDER BY id DESC LIMIT 500')
      .all() as {
      id: number;
      event_type: string;
      mission_id: string | null;
      world_id: number | null;
      competency: string;
      payload_json: string;
      timestamp: string;
    }[];
    return rows.map((r) => ({
      id: `nf-evt-${r.id}`,
      actor: { name: profile.displayName, mbox: 'mailto:local@neuralforge.lan' },
      verb: { id: `https://neuralforge.local/verbs/${r.event_type.toLowerCase()}`, display: { en: r.event_type } },
      object: {
        id: `https://neuralforge.local/missions/${r.mission_id ?? `world-${r.world_id ?? 0}`}`,
        definition: { name: { en: r.competency } },
      },
      result: { extensions: JSON.parse(r.payload_json) },
      timestamp: r.timestamp,
    }));
  }

  public recordArcadeScore(entry: {
    modeId: ArcadeModeId;
    alias: string;
    score: number;
    comboMax: number;
    durationSec: number;
    pacingMode: PacingMode;
    deviceLabel: string;
  }): { id: number; rank: number; record: ArcadeScoreRecord } {
    const cleanAlias = entry.alias.replace(/[^A-Za-z0-9 _.-]/g, '').trim().slice(0, 24) || 'Architect';
    const createdAt = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO hall_of_fame (mode_id, alias, score, combo_max, duration_sec, pacing_mode, device_label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.modeId,
        cleanAlias,
        Math.round(entry.score),
        Math.max(1, Math.round(entry.comboMax)),
        Math.max(1, Math.round(entry.durationSec)),
        entry.pacingMode,
        entry.deviceLabel.slice(0, 60),
        createdAt,
      );
    const id = Number(res.lastInsertRowid);
    const higher = this.db
      .prepare('SELECT COUNT(*) as cnt FROM hall_of_fame WHERE mode_id = ? AND score > ?')
      .get(entry.modeId, Math.round(entry.score)) as { cnt: number };
    const record: ArcadeScoreRecord = {
      id,
      modeId: entry.modeId,
      alias: cleanAlias,
      score: Math.round(entry.score),
      comboMax: Math.max(1, Math.round(entry.comboMax)),
      durationSec: Math.max(1, Math.round(entry.durationSec)),
      pacingMode: entry.pacingMode,
      deviceLabel: entry.deviceLabel.slice(0, 60),
      createdAt,
    };
    return { id, rank: higher.cnt + 1, record };
  }

  public getHallOfFame(modeId?: ArcadeModeId, limit = 50): ArcadeScoreRecord[] {
    const clamped = Math.max(1, Math.min(50, Math.round(limit)));
    const rows = (
      modeId
        ? this.db
            .prepare('SELECT * FROM hall_of_fame WHERE mode_id = ? ORDER BY score DESC, id ASC LIMIT ?')
            .all(modeId, clamped)
        : this.db
            .prepare('SELECT * FROM hall_of_fame ORDER BY score DESC, id ASC LIMIT ?')
            .all(clamped)
    ) as {
      id: number;
      mode_id: ArcadeModeId;
      alias: string;
      score: number;
      combo_max: number;
      duration_sec: number;
      pacing_mode: PacingMode;
      device_label: string;
      created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      modeId: r.mode_id,
      alias: r.alias,
      score: r.score,
      comboMax: r.combo_max,
      durationSec: r.duration_sec,
      pacingMode: r.pacing_mode,
      deviceLabel: r.device_label,
      createdAt: r.created_at,
    }));
  }

  public recordPracticalCompletion(entry: {
    taskId: string;
    modeId: ArcadeModeId;
    xpEarned: number;
    tokensEarned: number;
    rewardBadge: string;
  }): { newlyCompleted: boolean; completions: PracticalCompletionRecord[] } {
    const existing = this.db
      .prepare('SELECT task_id FROM practical_completions WHERE task_id = ?')
      .get(entry.taskId);
    if (!existing) {
      this.db
        .prepare(
          `INSERT INTO practical_completions (task_id, mode_id, xp_earned, tokens_earned, reward_badge, completed_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          entry.taskId.slice(0, 64),
          entry.modeId,
          Math.max(50, Math.min(1000, Math.round(entry.xpEarned))),
          Math.max(20, Math.min(500, Math.round(entry.tokensEarned))),
          entry.rewardBadge.slice(0, 80),
          new Date().toISOString(),
        );
    }
    return {
      newlyCompleted: !existing,
      completions: this.getPracticalCompletions(),
    };
  }

  public getPracticalCompletions(): PracticalCompletionRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM practical_completions ORDER BY completed_at ASC')
      .all() as {
      task_id: string;
      mode_id: ArcadeModeId;
      xp_earned: number;
      tokens_earned: number;
      reward_badge: string;
      completed_at: string;
    }[];
    return rows.map((r) => ({
      taskId: r.task_id,
      modeId: r.mode_id,
      xpEarned: r.xp_earned,
      tokensEarned: r.tokens_earned,
      rewardBadge: r.reward_badge,
      completedAt: r.completed_at,
    }));
  }

  public close(): void {
    this.db.close();
  }
}
