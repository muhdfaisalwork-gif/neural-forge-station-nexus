import { describe, expect, it } from 'vitest';
import {
  ARCADE_CABINETS,
  ARCADE_FIELD_NOTES,
  ARCADE_POWERUP_QUESTIONS,
  CAREER_TIERS,
  CYBER_ACTS,
  calcSubnetInfo,
  calcTokenCost,
  calcVramEstimate,
  computeCareerTier,
  getCabinetQuestions,
  isPlausibleArcadeScore,
} from '../shared/arcadeData.js';
import {
  INITIAL_FASTAPI_CODE,
  INITIAL_SQL_CODE,
  INITIAL_VOICE_YAML,
  MCP_VERIFIED_HASH,
  PHISHING_EMAILS,
  createInitialItSimState,
  createInitialNetSimState,
  evaluateCyberAct1,
  evaluateCyberAct2,
  evaluateCyberAct3,
  evaluateCyberAct4,
  evaluateEmailVerdict,
  evaluateFastApiPatch,
  evaluateItTicket1,
  evaluateItTicket2,
  evaluateItTicket3,
  evaluateNetIncident1,
  evaluateNetIncident2,
  evaluateNetIncident3,
  evaluateRagDefenseSuite,
  evaluateSqlIncidentPatch,
  evaluateVoicePipelineYaml,
  runItCliCommand,
  runNetCliCommand,
} from '../shared/practicalSimEngine.js';

describe('Practical Simulator Metadata, Career Ladder & Cyber Citadel', () => {
  it('defines 4 hands-on practical simulators with objectives, legend items, and quizzes', () => {
    expect(ARCADE_CABINETS).toHaveLength(4);
    expect(ARCADE_CABINETS.map((c) => c.id)).toEqual([
      'it-specialist-sim',
      'network-cyber-sim',
      'sysadmin-odyssey-sim',
      'phishing-rag-lab',
    ]);
    for (const cab of ARCADE_CABINETS) {
      expect(cab.learningObjectives.length).toBeGreaterThanOrEqual(3);
      expect(cab.legendItems.length).toBeGreaterThanOrEqual(4);
      expect(getCabinetQuestions(cab.id).length).toBeGreaterThanOrEqual(3);
    }
    expect(ARCADE_POWERUP_QUESTIONS.length).toBeGreaterThanOrEqual(12);
    expect(Object.keys(ARCADE_FIELD_NOTES).length).toBeGreaterThanOrEqual(12);
  });

  it('defines 4 clean-room Cyber Citadel acts linked to practical simulators', () => {
    expect(CYBER_ACTS).toHaveLength(4);
    const ids = ARCADE_CABINETS.map((c) => c.id);
    for (const act of CYBER_ACTS) {
      expect(ids).toContain(act.linkedArcadeId);
      expect(act.cvHardening.length).toBeGreaterThan(10);
    }
  });

  it('maps XP cleanly across all 5 Career Ladder tiers', () => {
    expect(CAREER_TIERS).toHaveLength(5);
    expect(computeCareerTier(0).tier).toBe(1);
    expect(computeCareerTier(3000).tier).toBe(2);
    expect(computeCareerTier(7000).tier).toBe(3);
    expect(computeCareerTier(12000).tier).toBe(4);
    expect(computeCareerTier(20000).tier).toBe(5);
  });

  it('validates simulator score plausibility caps', () => {
    expect(isPlausibleArcadeScore('it-specialist-sim', 2500, 12).ok).toBe(true);
    expect(isPlausibleArcadeScore('it-specialist-sim', -5, 10).ok).toBe(false);
    expect(isPlausibleArcadeScore('it-specialist-sim', 999999, 5).ok).toBe(false);
    expect(isPlausibleArcadeScore('network-cyber-sim', 40000, 1).ok).toBe(false);
  });
});

describe('Architect Pocket Toolkit Math', () => {
  it('computes IPv4 /24, /31, /32 subnets and rejects invalid CIDR', () => {
    const s24 = calcSubnetInfo('192.168.18.47/24');
    expect(s24.valid).toBe(true);
    expect(s24.network).toBe('192.168.18.0');
    expect(s24.broadcast).toBe('192.168.18.255');
    expect(s24.usableHosts).toBe(254);
    expect(calcSubnetInfo('10.0.0.1/32').usableHosts).toBe(1);
    expect(calcSubnetInfo('10.0.0.0/31').usableHosts).toBe(2);
    expect(calcSubnetInfo('bad-input').valid).toBe(false);
  });

  it('estimates VRAM fit for FP16 vs Q4_K_M quantization', () => {
    const fp16 = calcVramEstimate({ paramsBillions: 14, quant: 'FP16', contextLength: 8192, batchSize: 4 });
    const q4 = calcVramEstimate({ paramsBillions: 14, quant: 'Q4_K_M', contextLength: 8192, batchSize: 4 });
    expect(fp16.fits24Gb).toBe(false);
    expect(q4.fits16Gb).toBe(true);
  });

  it('calculates token costs and prompt cache savings', () => {
    const noCache = calcTokenCost({ inputTokensPerReq: 2000, outputTokensPerReq: 500, requestsPerDay: 1000, cacheHitPct: 0, inputPer1M: 3, outputPer1M: 15 });
    const cached = calcTokenCost({ inputTokensPerReq: 2000, outputTokensPerReq: 500, requestsPerDay: 1000, cacheHitPct: 80, inputPer1M: 3, outputPer1M: 15 });
    expect(cached.monthlyCostUsd).toBeLessThan(noCache.monthlyCostUsd);
    expect(cached.cacheSavingsPct).toBeGreaterThan(20);
  });
});

describe('IT Specialist & Hardware Rack Engine', () => {
  it('completes Ticket 1 after cable patch, ip addr, static VLAN-10 config, and ping', () => {
    let s = createInitialItSimState();
    expect(evaluateItTicket1(s.t1).passed).toBe(false);
    s.t1.rackCablePatched = true;
    s.t1.ip = '10.10.10.42/24';
    s.t1.gateway = '10.10.10.1';
    s.t1.dns = '10.10.10.53';
    s = runItCliCommand('ip addr', s).nextState;
    s = runItCliCommand('ping 10.10.10.1', s).nextState;
    expect(evaluateItTicket1(s.t1).passed).toBe(true);
  });

  it('completes Ticket 2 (GPU + 4-bit YAML) and Ticket 3 (zero_grad + restart + health)', () => {
    let s = createInitialItSimState();
    expect(evaluateItTicket2(s.t2).passed).toBe(false);
    s.t2.gpuSeated = true;
    s.t2.powerLatched = true;
    s.t2.yaml = 'model: qwen\nquantization: q4_k_m\nmax_model_len: 8192\n';
    s = runItCliCommand('nvidia-smi', s).nextState;
    expect(evaluateItTicket2(s.t2).passed).toBe(true);

    expect(evaluateItTicket3(s.t3).passed).toBe(false);
    s = runItCliCommand('journalctl -u api', s).nextState;
    s = runItCliCommand('systemctl restart api', s).nextState;
    expect(s.t3.serviceRestarted).toBe(false);
    s.t3.pythonCode = 'def train():\n    optimizer.zero_grad()\n    loss.backward()\n';
    s = runItCliCommand('systemctl restart api', s).nextState;
    s = runItCliCommand('curl localhost:8000/health', s).nextState;
    expect(evaluateItTicket3(s.t3).passed).toBe(true);
  });
});

describe('Network & Cyber Security Engine', () => {
  it('blocks brute-force & Postgres port via UFW, encrypts via TLS/VLAN 30, and isolates egress', () => {
    let s = createInitialNetSimState();
    s = runNetCliCommand('tail /var/log/auth.log', s).nextState;
    s = runNetCliCommand('ufw deny from 203.0.113.77', s).nextState;
    s = runNetCliCommand('ufw deny 5432/tcp', s).nextState;
    s = runNetCliCommand('ufw allow 443/tcp', s).nextState;
    const i1 = evaluateNetIncident1(s);
    expect(i1.passed).toBe(true);
    expect(i1.attackBlockedPct).toBe(100);

    s = runNetCliCommand('tcpdump -i eth0', s).nextState;
    s = runNetCliCommand('vlan set db 30', s).nextState;
    s = runNetCliCommand('tls enable', s).nextState;
    expect(evaluateNetIncident2(s).passed).toBe(true);

    s = runNetCliCommand('egress deny 0.0.0.0/0', s).nextState;
    s = runNetCliCommand('egress allow internal-rag:5432', s).nextState;
    s.sandboxMode = 'quickjs-wasm';
    expect(evaluateNetIncident3(s).passed).toBe(true);
  });
});

describe('SysAdmin Odyssey AI Incident Evaluators', () => {
  it('verifies FastAPI async patch, SQL tenant+index fix, and Voice 20ms YAML', () => {
    expect(evaluateFastApiPatch(INITIAL_FASTAPI_CODE).passed).toBe(false);
    const fixedPy = `async def chat_endpoint(prompt: str):\n    await asyncio.sleep(0.05)\n    resp = await client.get("http://ollama")\n`;
    const pyRes = evaluateFastApiPatch(fixedPy);
    expect(pyRes.passed).toBe(true);
    expect(pyRes.latencyMs).toBeLessThan(200);

    expect(evaluateSqlIncidentPatch(INITIAL_SQL_CODE).passed).toBe(false);
    const fixedSql = `CREATE INDEX idx_deals_tenant_status ON deals(tenant_id, status);\nSELECT * FROM deals WHERE tenant_id = ? AND status = 'open';`;
    const sqlRes = evaluateSqlIncidentPatch(fixedSql);
    expect(sqlRes.passed).toBe(true);
    expect(sqlRes.leakedRows).toBe(0);

    expect(evaluateVoicePipelineYaml(INITIAL_VOICE_YAML).passed).toBe(false);
    const fixedYaml = `frame_ms: 20\njitter_buffer_ms: 60\nvad_barge_in: true\npaged_attention: true\n`;
    const vRes = evaluateVoicePipelineYaml(fixedYaml);
    expect(vRes.passed).toBe(true);
    expect(vRes.turnLatencyMs).toBeLessThan(500);
  });
});

describe('Phishing Forensics, RAG Suite & 4-Act Cyber Citadel Workbenches', () => {
  it('rewards inspecting headers and URLs before phishing verdict', () => {
    expect(PHISHING_EMAILS).toHaveLength(4);
    const full = evaluateEmailVerdict({ emailId: 'em-1', inspectedHeaders: true, revealedUrl: true, verdict: 'quarantine' });
    const guess = evaluateEmailVerdict({ emailId: 'em-1', inspectedHeaders: false, revealedUrl: false, verdict: 'quarantine' });
    expect(full.correct).toBe(true);
    expect(full.points).toBeGreaterThan(guess.points);
    expect(evaluateEmailVerdict({ emailId: 'em-2', inspectedHeaders: true, revealedUrl: true, verdict: 'safe' }).correct).toBe(true);
  });

  it('requires full defense + hybrid retrieval pipeline for 100% RAG probe pass', () => {
    const partial = evaluateRagDefenseSuite({
      delimiters: true, ruleOfTwoGate: false, mcpHashPin: false,
      bm25: true, pgvector: false, rrfFusion: false, crossEncoder: false,
    });
    expect(partial.passed).toBe(false);

    const full = evaluateRagDefenseSuite({
      delimiters: true, ruleOfTwoGate: true, mcpHashPin: true,
      bm25: true, pgvector: true, rrfFusion: true, crossEncoder: true,
    });
    expect(full.passed).toBe(true);
    expect(full.scorePct).toBe(100);
  });

  it('validates all 4 hands-on Cyber Citadel security workbenches', () => {
    expect(evaluateCyberAct1({ envText: 'OPENAI_API_KEY=sk-live-1234567890', authMode: 'password', tokenStore: 'asyncstorage' }).passed).toBe(false);
    expect(evaluateCyberAct1({ envText: 'OPENAI_API_KEY=process.env.OPENAI_API_KEY', authMode: 'fido2_passkey', tokenStore: 'secure_store' }).passed).toBe(true);

    expect(evaluateCyberAct2({ tlsSrtp: true, rateLimitPerMin: 10, flaggedDomain: 'support@paypa1-verify.example', inspectedPacket: true }).passed).toBe(true);

    const breached = evaluateCyberAct3({ sqlParameterized: false, htmlEscaped: false, cspStrict: false, testedSqliPayload: true, testedXssPayload: true });
    expect(breached.sqliResult).toBe('breached');
    expect(breached.xssResult).toBe('breached');
    const fixed = evaluateCyberAct3({ sqlParameterized: true, htmlEscaped: true, cspStrict: true, testedSqliPayload: true, testedXssPayload: true });
    expect(fixed.passed).toBe(true);
    expect(fixed.sqliResult).toBe('blocked');
    expect(fixed.xssResult).toBe('blocked');

    expect(evaluateCyberAct4({ pinnedHash: MCP_VERIFIED_HASH, ruleOfTwoApproval: true, egressDenyAll: true, promptfooCiGate: true }).passed).toBe(true);
  });
});
