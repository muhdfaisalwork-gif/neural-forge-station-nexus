export type WorldId = 1 | 2 | 3 | 4 | 5 | 6;

export type MissionId =
  | '1.1' | '1.2' | '1.3' | '1.4'
  | '2.1' | '2.2' | '2.3'
  | '3.1' | '3.2' | '3.3'
  | '4.1' | '4.2' | '4.3'
  | '5.1' | '5.2' | '5.3'
  | '6.1' | '6.2' | '6.3';

export type AxisDirection = 'lower' | 'higher';

export interface ParetoAxis {
  key: 'x' | 'y' | 'z';
  label: string;
  unit: string;
  direction: AxisDirection;
  target: number;
  bins: number[]; // 10 histogram bucket counts representing baseline cohort distribution
  min: number;
  max: number;
}

export interface MissionMetricResult {
  x: number;
  y: number;
  z: number;
}

export interface VerifierResult {
  passed: boolean;
  score: number; // 0..100
  checks: {
    id: string;
    label: string;
    passed: boolean;
    detail: string;
    category: 'F2P' | 'P2P' | 'SECURITY' | 'PERF';
  }[];
  metrics: MissionMetricResult;
  summary: string;
  failureSignature?: string;
}

export interface MissionMeta {
  id: MissionId;
  worldId: WorldId;
  title: string;
  subtitle: string;
  courseParts: string[];
  cvAnchor: string;
  isBoss: boolean;
  sandboxType: 'ts' | 'sql' | 'quickjs' | 'pyodide' | 'dag' | 'voice' | 'three';
  brief: string;
  objective: string;
  unlocksModule: string;
  hints: [string, string, string];
  paretoAxes: [ParetoAxis, ParetoAxis, ParetoAxis];
  starterCode?: string;
  codeLanguage?: 'python' | 'sql' | 'json';
}

export interface WorldMeta {
  id: WorldId;
  code: string;
  title: string;
  tagline: string;
  courseParts: string;
  color: string;
  bayCoords: { x: number; y: number }; // normalized isometric grid coords
  missionIds: MissionId[];
  ambientFreq: number; // base drone Hz for procedural Web Audio
}

export interface MissionProgress {
  missionId: MissionId;
  status: 'locked' | 'available' | 'cleared' | 'mastered';
  bestScore: number;
  bestMetrics: MissionMetricResult | null;
  attempts: number;
  lastClearedAt: string | null;
  hintsUsed: number;
}

export interface ParetoRunRecord {
  id: number;
  missionId: MissionId;
  score: number;
  x: number;
  y: number;
  z: number;
  passed: boolean;
  deviceLabel: string;
  createdAt: string;
}

export interface FsrsCardState {
  id: string;
  worldId: WorldId;
  title: string;
  prompt: string;
  answer: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
}

export type PacingMode = 'cozy' | 'arcade' | 'hardcore';
export type TextScale = 100 | 125 | 150;
export type ArcadeModeId =
  | 'it-specialist-sim'
  | 'network-cyber-sim'
  | 'sysadmin-odyssey-sim'
  | 'phishing-rag-lab';

export interface ArcadeScoreRecord {
  id: number;
  modeId: ArcadeModeId;
  alias: string;
  score: number;
  comboMax: number;
  durationSec: number;
  pacingMode: PacingMode;
  deviceLabel: string;
  createdAt: string;
}

export interface HallOfFameResponse {
  entries: ArcadeScoreRecord[];
  total: number;
}

export interface PracticalCompletionRecord {
  taskId: string;
  modeId: ArcadeModeId;
  xpEarned: number;
  tokensEarned: number;
  rewardBadge: string;
  completedAt: string;
}

export interface GameSettings {
  playerName: string;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambienceVolume: number; // 0..1
  muted: boolean;
  reducedMotion: boolean;
  disableShake: boolean;
  liteVerifier: boolean;
  tutorEnabled: boolean;
  tutorEndpoint: string;
  tutorModel: string;
  guidedMode: boolean;
  onboardingDismissed: boolean;
  pacingMode: PacingMode;
  textScale: TextScale;
}

export interface UnlockedModule {
  id: string;
  worldId: WorldId;
  missionId: MissionId;
  name: string;
  summary: string;
  unlockedAt: string;
}

export interface EcdEvent {
  eventType:
    | 'MISSION_START'
    | 'MISSION_RUN'
    | 'MISSION_PASS'
    | 'MISSION_FAIL'
    | 'HINT_OPENED'
    | 'PAGER_REVIEW'
    | 'WORLD_ENTER'
    | 'SANDBOX_TIMEOUT';
  missionId?: MissionId;
  worldId?: WorldId;
  competency: string;
  payload: Record<string, unknown>;
  timestamp?: string;
}

export interface HealthResponse {
  status: 'ok';
  app: 'neural-forge-station-nexus';
  version: string;
  serverStartId: string;
  protocol: 'http' | 'https';
  port: number;
  lanUrls: string[];
  primaryUrl: string;
  qrDataUrl: string;
  pinRequired: boolean;
  paired: boolean;
  uptimeSec: number;
  pyodideAvailable: boolean;
}

export interface GameStateResponse {
  profile: { id: string; displayName: string; createdAt: string };
  progress: Record<MissionId, MissionProgress>;
  unlockedModules: UnlockedModule[];
  settings: GameSettings;
  duePagerCount: number;
  stationMasteryPct: number;
  practicalCompletions?: PracticalCompletionRecord[];
}

export interface ResourceEntry {
  id: string;
  title: string;
  url: string;
  category: string;
  description: string;
  license: string;
}
