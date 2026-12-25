import Fastify, { type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { GameDatabase } from './db.js';
import { generateQrDataUrl, generateQrTerminal, getLanUrls } from './lan.js';
import {
  applySecurityHeaders,
  createSecurityConfig,
  generateSessionToken,
  getSessionCookie,
  hashSessionToken,
  isLocalOrLanOrigin,
  setSessionCookie,
  verifyPin,
} from './security.js';
import type { ArcadeModeId, MissionId } from '../shared/types.js';
import { isPlausibleArcadeScore } from '../shared/arcadeData.js';

const TOTAL_MISSIONS = 19; // 4 in W1 + 3 each in W2-W6

function parseArgs(argv: string[]) {
  const getFlag = (name: string): string | undefined => {
    const idx = argv.indexOf(`--${name}`);
    if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith('--')) return argv[idx + 1];
    return undefined;
  };
  return {
    port: Number(getFlag('port') ?? process.env.PORT ?? 3000),
    host: getFlag('host') ?? process.env.HOST ?? '0.0.0.0',
    pin: getFlag('pin') ?? process.env.NEURAL_FORGE_PIN ?? '',
    httpsCert: getFlag('https-cert') ?? process.env.NEURAL_FORGE_HTTPS_CERT,
    httpsKey: getFlag('https-key') ?? process.env.NEURAL_FORGE_HTTPS_KEY,
    dbPath: getFlag('db') ?? process.env.NEURAL_FORGE_DB_PATH ?? path.resolve(process.cwd(), 'data/neural-forge.sqlite'),
    noOpen: argv.includes('--no-open'),
    strictPort: argv.includes('--strict-port'),
  };
}

export interface ServerOptions {
  port?: number;
  host?: string;
  pin?: string;
  dbPath?: string;
  httpsCert?: string;
  httpsKey?: string;
  staticDir?: string;
  logger?: boolean;
}

export async function createGameServer(opts: ServerOptions = {}): Promise<{
  app: FastifyInstance;
  db: GameDatabase;
  protocol: 'http' | 'https';
  port: number;
  serverStartId: string;
  setPort: (nextPort: number) => void;
}> {
  let activePort = opts.port ?? 3000;
  const protocol: 'http' | 'https' = opts.httpsCert && opts.httpsKey ? 'https' : 'http';
  const httpsOpt =
    protocol === 'https' && opts.httpsCert && opts.httpsKey
      ? {
          cert: fs.readFileSync(opts.httpsCert),
          key: fs.readFileSync(opts.httpsKey),
        }
      : undefined;

  const app = Fastify({
    logger: opts.logger ?? false,
    bodyLimit: 512 * 1024,
    ...(httpsOpt ? { https: httpsOpt } : {}),
  });

  const db = new GameDatabase(opts.dbPath ?? path.resolve(process.cwd(), 'data/neural-forge.sqlite'));
  const sec = createSecurityConfig(opts.pin);
  const serverStartId = crypto.randomBytes(8).toString('hex');
  const startTime = Date.now();
  const staticDir = opts.staticDir ?? path.resolve(process.cwd(), 'dist/client');
  const pyodideAvailable = fs.existsSync(path.resolve(process.cwd(), 'client/public/vendor/pyodide/pyodide.mjs')) ||
    fs.existsSync(path.join(staticDir, 'vendor/pyodide/pyodide.mjs'));

  await app.register(fastifyCookie);
  await app.register(fastifyRateLimit, {
    max: 600,
    timeWindow: '1 minute',
    allowList: (req) => !req.url.startsWith('/api/') || req.url.startsWith('/api/health'),
  });

  app.addHook('onSend', async (_req, reply, payload) => {
    applySecurityHeaders(reply);
    return payload;
  });

  app.addHook('preHandler', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      if (!isLocalOrLanOrigin(req.headers.origin, req.headers.host)) {
        return reply.code(403).send({ error: 'Cross-origin request blocked by LAN guard.' });
      }
    }
    if (req.url.startsWith('/api/health') || req.url.startsWith('/api/pair')) return;
    if (sec.pinRequired) {
      const token = getSessionCookie(req);
      if (!token || !db.hasSession(hashSessionToken(token))) {
        return reply.code(401).send({ error: 'Pairing PIN required.', pinRequired: true });
      }
    }
  });

  app.get('/api/health', async (req) => {
    const lanUrls = getLanUrls(protocol, activePort);
    const primaryUrl = lanUrls[0];
    const qrDataUrl = await generateQrDataUrl(primaryUrl);
    const token = getSessionCookie(req);
    const paired = !sec.pinRequired || (Boolean(token) && db.hasSession(hashSessionToken(token!)));
    return {
      status: 'ok',
      app: 'neural-forge-station-nexus',
      version: '1.0.0',
      serverStartId,
      protocol,
      port: activePort,
      lanUrls,
      primaryUrl,
      qrDataUrl,
      pinRequired: sec.pinRequired,
      paired,
      uptimeSec: Math.round((Date.now() - startTime) / 1000),
      pyodideAvailable,
    };
  });

  app.post('/api/pair', async (req, reply) => {
    const bodySchema = z.object({
      pin: z.string().max(16).default(''),
      deviceLabel: z.string().max(60).default('LAN Device'),
    });
    const parsed = bodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid pairing payload.' });
    if (!verifyPin(sec, parsed.data.pin)) {
      return reply.code(401).send({ error: 'Incorrect pairing PIN.' });
    }
    const token = generateSessionToken();
    db.saveSession(hashSessionToken(token), parsed.data.deviceLabel);
    setSessionCookie(reply, token, protocol === 'https');
    return { ok: true, paired: true };
  });

  app.get('/api/state', async () => {
    const progress = db.getAllProgress();
    const clearedOrMastered = Object.values(progress).filter((p) => p.status === 'cleared' || p.status === 'mastered').length;
    const cards = db.getFsrsCards();
    const nowMs = Date.now();
    const duePagerCount = cards.filter((c) => new Date(c.due).getTime() <= nowMs).length;
    return {
      profile: db.getProfile(),
      progress,
      unlockedModules: db.getUnlockedModules(),
      settings: db.getSettings(),
      duePagerCount,
      stationMasteryPct: Math.round((clearedOrMastered / TOTAL_MISSIONS) * 100),
      practicalCompletions: db.getPracticalCompletions(),
    };
  });

  app.put('/api/settings', async (req, reply) => {
    const schema = z.object({
      playerName: z.string().min(1).max(40).optional(),
      masterVolume: z.number().min(0).max(1).optional(),
      sfxVolume: z.number().min(0).max(1).optional(),
      ambienceVolume: z.number().min(0).max(1).optional(),
      muted: z.boolean().optional(),
      reducedMotion: z.boolean().optional(),
      disableShake: z.boolean().optional(),
      liteVerifier: z.boolean().optional(),
      tutorEnabled: z.boolean().optional(),
      tutorEndpoint: z.string().max(200).optional(),
      tutorModel: z.string().max(80).optional(),
      guidedMode: z.boolean().optional(),
      onboardingDismissed: z.boolean().optional(),
      pacingMode: z.enum(['cozy', 'arcade', 'hardcore']).optional(),
      textScale: z.union([z.literal(100), z.literal(125), z.literal(150)]).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid settings.' });
    return { settings: db.updateSettings(parsed.data) };
  });

  app.post('/api/runs', async (req, reply) => {
    const schema = z.object({
      missionId: z.string().regex(/^[1-6]\.[1-4]$/),
      worldId: z.number().int().min(1).max(6),
      score: z.number().min(0).max(100),
      x: z.number().finite(),
      y: z.number().finite(),
      z: z.number().finite(),
      passed: z.boolean(),
      deviceLabel: z.string().max(60).default('Browser'),
      unlockModule: z
        .object({
          id: z.string().max(80),
          name: z.string().max(100),
          summary: z.string().max(260),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid run payload.' });
    const result = db.recordRun({
      ...parsed.data,
      missionId: parsed.data.missionId as MissionId,
    });
    db.logEvent({
      eventType: parsed.data.passed ? 'MISSION_PASS' : 'MISSION_FAIL',
      missionId: parsed.data.missionId as MissionId,
      worldId: parsed.data.worldId as 1 | 2 | 3 | 4 | 5 | 6,
      competency: `mission:${parsed.data.missionId}`,
      payload: { score: parsed.data.score, x: parsed.data.x, y: parsed.data.y, z: parsed.data.z },
    });
    return result;
  });

  app.get('/api/pareto/:missionId', async (req, reply) => {
    const { missionId } = req.params as { missionId: string };
    if (!/^[1-6]\.[1-4]$/.test(missionId)) return reply.code(400).send({ error: 'Invalid missionId.' });
    return { missionId, runs: db.getParetoRuns(missionId as MissionId) };
  });

  app.get('/api/arcade/leaderboard', async (req) => {
    const q = req.query as { mode?: string; limit?: string };
    const validModes: ArcadeModeId[] = [
      'it-specialist-sim',
      'network-cyber-sim',
      'sysadmin-odyssey-sim',
      'phishing-rag-lab',
    ];
    const mode = q.mode && validModes.includes(q.mode as ArcadeModeId) ? (q.mode as ArcadeModeId) : undefined;
    const limit = Math.max(1, Math.min(50, Number(q.limit ?? 50) || 50));
    const entries = db.getHallOfFame(mode, limit);
    return { entries, total: entries.length };
  });

  app.post('/api/arcade/scores', async (req, reply) => {
    const schema = z.object({
      modeId: z.enum(['it-specialist-sim', 'network-cyber-sim', 'sysadmin-odyssey-sim', 'phishing-rag-lab']),
      alias: z.string().min(1).max(32),
      score: z.number().int().min(0),
      comboMax: z.number().int().min(1).max(999).default(1),
      durationSec: z.number().int().min(1).max(7200).default(10),
      pacingMode: z.enum(['cozy', 'arcade', 'hardcore']).default('arcade'),
      deviceLabel: z.string().max(60).default('Browser'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid arcade score payload.' });
    const check = isPlausibleArcadeScore(parsed.data.modeId, parsed.data.score, parsed.data.durationSec);
    if (!check.ok) return reply.code(400).send({ error: check.reason ?? 'Score failed plausibility check.' });
    const saved = db.recordArcadeScore(parsed.data);
    return { ok: true, ...saved };
  });

  app.post('/api/practical/complete', async (req, reply) => {
    const schema = z.object({
      taskId: z.string().min(2).max(64),
      modeId: z.enum(['it-specialist-sim', 'network-cyber-sim', 'sysadmin-odyssey-sim', 'phishing-rag-lab']),
      xpEarned: z.number().int().min(50).max(1000),
      tokensEarned: z.number().int().min(20).max(500),
      rewardBadge: z.string().min(1).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid practical completion payload.' });
    const saved = db.recordPracticalCompletion(parsed.data);
    if (saved.newlyCompleted) {
      db.logEvent({
        eventType: 'MISSION_PASS',
        competency: `practical:${parsed.data.taskId}`,
        payload: {
          modeId: parsed.data.modeId,
          xpEarned: parsed.data.xpEarned,
          tokensEarned: parsed.data.tokensEarned,
        },
      });
    }
    return { ok: true, ...saved };
  });

  app.get('/api/fsrs', async () => {
    return { cards: db.getFsrsCards() };
  });

  app.post('/api/fsrs/review', async (req, reply) => {
    const schema = z.object({
      cardId: z.string().max(80),
      rating: z.enum(['again', 'hard', 'good', 'easy']),
      correct: z.boolean(),
      due: z.string(),
      stability: z.number().finite(),
      difficulty: z.number().finite(),
      elapsedDays: z.number().finite(),
      scheduledDays: z.number().finite(),
      reps: z.number().int().min(0),
      lapses: z.number().int().min(0),
      state: z.number().int().min(0).max(3),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid FSRS review.' });
    const updated = db.updateFsrsCard(parsed.data.cardId, {
      due: parsed.data.due,
      stability: parsed.data.stability,
      difficulty: parsed.data.difficulty,
      elapsedDays: parsed.data.elapsedDays,
      scheduledDays: parsed.data.scheduledDays,
      reps: parsed.data.reps,
      lapses: parsed.data.lapses,
      state: parsed.data.state,
      lastReview: new Date().toISOString(),
    });
    if (!updated) return reply.code(404).send({ error: 'Card not found.' });
    db.logEvent({
      eventType: 'PAGER_REVIEW',
      worldId: updated.worldId,
      competency: `fsrs:${updated.id}`,
      payload: { rating: parsed.data.rating, correct: parsed.data.correct },
    });
    return { card: updated };
  });

  app.post('/api/events', async (req, reply) => {
    const schema = z.object({
      eventType: z.enum([
        'MISSION_START',
        'MISSION_RUN',
        'MISSION_PASS',
        'MISSION_FAIL',
        'HINT_OPENED',
        'PAGER_REVIEW',
        'WORLD_ENTER',
        'SANDBOX_TIMEOUT',
      ]),
      missionId: z.string().regex(/^[1-6]\.[1-4]$/).optional(),
      worldId: z.number().int().min(1).max(6).optional(),
      competency: z.string().max(80),
      payload: z.record(z.unknown()).default({}),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid event payload.' });
    db.logEvent({
      eventType: parsed.data.eventType,
      missionId: parsed.data.missionId as MissionId | undefined,
      worldId: parsed.data.worldId as 1 | 2 | 3 | 4 | 5 | 6 | undefined,
      competency: parsed.data.competency,
      payload: parsed.data.payload,
    });
    return { ok: true };
  });

  app.get('/api/export/xapi', async (_req, reply) => {
    reply.header('Content-Disposition', 'attachment; filename="neural-forge-xapi.json"');
    return {
      generator: 'Neural Forge: Station Nexus v1.0.0',
      exportedAt: new Date().toISOString(),
      statements: db.exportXapiStatements(),
    };
  });

  app.post('/api/tutor', async (req, reply) => {
    const schema = z.object({
      missionId: z.string().max(12),
      question: z.string().max(600),
      hints: z.array(z.string()).max(4).default([]),
      tier: z.number().int().min(0).max(2).default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid tutor request.' });

    const apiKey = process.env.TUTOR_API_KEY;
    const apiUrl = process.env.TUTOR_API_URL;
    if (!apiKey || !apiUrl) {
      const hint = parsed.data.hints[parsed.data.tier] ?? 'Check the active constraint gauges and test one variable at a time.';
      return {
        mode: 'offline-socratic',
        reply: `Offline Socratic Coach (no BYOK key configured): ${hint}`,
      };
    }
    return {
      mode: 'byok-disabled-hint',
      reply: `BYOK endpoint is configured but deferred in LAN-safe mode; guided question: ${parsed.data.hints[parsed.data.tier] ?? 'Compare your failing check against the target invariant.'}`,
    };
  });

  if (fs.existsSync(staticDir)) {
    await app.register(fastifyStatic, {
      root: staticDir,
      prefix: '/',
      wildcard: false,
    });
    app.setNotFoundHandler(async (req, reply) => {
      if (req.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'API route not found.' });
      }
      return reply.sendFile('index.html');
    });
  }

  return {
    app,
    db,
    protocol,
    port: activePort,
    serverStartId,
    setPort: (nextPort: number) => {
      activePort = nextPort;
    },
  };
}

function openBrowser(url: string): void {
  try {
    const [bin, args] =
      process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : process.platform === 'darwin'
          ? ['open', [url]]
          : ['xdg-open', [url]];
    const child = spawn(bin, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
  } catch {
    // Non-fatal: URL is already printed in the terminal.
  }
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const args = parseArgs(process.argv.slice(2));
  const { app, db, protocol, setPort } = await createGameServer({
    port: args.port,
    host: args.host,
    pin: args.pin,
    dbPath: args.dbPath,
    httpsCert: args.httpsCert,
    httpsKey: args.httpsKey,
  });

  const shutdown = async () => {
    console.log('\nShutting down Neural Forge LAN server... mobile/tablet sessions will now pause.');
    await app.close();
    db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  let boundPort = args.port;
  const maxPort = args.strictPort ? args.port : args.port + 20;
  while (true) {
    try {
      await app.listen({ port: boundPort, host: args.host });
      break;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EADDRINUSE' && !args.strictPort && boundPort < maxPort) {
        console.log(`Port ${boundPort} is already in use — switching to port ${boundPort + 1}...`);
        boundPort += 1;
        continue;
      }
      throw err;
    }
  }
  setPort(boundPort);
  const localUrl = `${protocol}://127.0.0.1:${boundPort}`;
  const lanUrls = getLanUrls(protocol, boundPort);
  const qr = await generateQrTerminal(lanUrls[0]);

  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║        NEURAL FORGE: STATION NEXUS — LAN HOST READY        ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`  PC Browser : ${localUrl}`);
  for (const u of lanUrls) console.log(`  Phone/Tab  : ${u}`);
  if (args.pin) console.log(`  Pairing PIN: ${args.pin}`);
  console.log('\n  Scan from Android / iOS / iPadOS on the same Wi-Fi:\n');
  console.log(qr);
  console.log('  Note: Stop this server (Ctrl+C) to immediately end mobile/tablet play.\n');

  if (!args.noOpen) openBrowser(localUrl);
}
