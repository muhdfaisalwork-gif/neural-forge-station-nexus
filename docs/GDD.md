# Game Design Document — Neural Forge: Station Nexus

**License:** MIT | **Platforms:** Windows, macOS, Linux (host PC) + Android, iOS, iPadOS (LAN browser) | **Engine:** React 19 + Vite + PixiJS v8 + lazy Three.js + React Flow + SQLite WASM (`sql.js`) + QuickJS-WASM + Node.js (`node:sqlite` + Fastify)

## 1. Player Promise

You are the Principal AI Systems Architect aboard **Station Nexus**. Diagnose stalling memory tiers, stabilize exploding gradients, isolate multi-tenant SQL leaks, tune Transformer KV caches, wire cycle-free agent DAGs, and survive red-team CTF drills — all in tactile, touch-friendly engineering simulations hosted exclusively on your own PC over Wi-Fi.

## 2. Core Loop & 2D Isometric RPG Systems

## 2A. Playable 5-Level Action-RPG Campaign (`client/src/game/ActionRpgArena.tsx`)

- **Real-Time 60 FPS Combat:** Play directly as **Muhammad Faisal Afzal + NEXUS-01** across a `1440×860` sci-fi arena with smooth camera follow, server-rack cover, magnetic **XP Orbs**, **Tokens**, and **HP Cores**:
  - `WASD` / Arrows / Mobile Virtual Thumbstick: Move & dodge telegraphed enemy shots
  - `Space` / Click Canvas / `ZAP`: Fire glowing cyan **Neural Pulse** bolts
  - `Shift` / Right-Click / `SHIELD`: Raise **`PROMPT_SHIELD.SH`** to block & **PARRY** enemy bullets back for **2× CRIT**
  - `Q`: **Phase Dash** burst with brief invincibility & cyan afterimages
  - **NEXUS-01 Auto-Drone:** Automatically fires cyan laser beams at the nearest threat
  - `E` / `HACK [E]` Terminal: Opens the hands-on **Boss Shield-Break Modal** (pauses combat cleanly!)
- **5 Boss Levels (Zero MCQs — Real Practical Fixes Break Each Boss Shield):**
  1. **Level 1 — The Rack Room** (`Memory Leak Glitch`) — RJ45 patch + `ip addr` + VLAN-10 IP/GW + `ping 10.10.10.1`
  2. **Level 2 — Firewall Citadel** (`Prompt Injection Wyrm`) — `auth.log` + `ufw deny from 203.0.113.77` + `ufw deny 5432/tcp`
  3. **Level 3 — Async Reactor NOC** (`Rogue Agent Loop`) — Convert FastAPI `def` / `time.sleep` / `requests.get` to `async/await`
  4. **Level 4 — Phishing & RAG Vault** (`Indirect Poisoning Parasite`) — Raw `SPF/DKIM/DMARC` header triage + RAG Citation & Prompt Guards
  5. **Level 5 — Citadel Core** (`BOSS: The Backprop Leviathan`) — Triple-Lock: `optimizer.zero_grad()` + parameterized SQL `?` + pinned MCP SHA-256 hash
- **Collectible Engineering Tools & Interactive Racks (15 Total, 3 per Level):** Each arena spawns 3 glowing hardware/security collectibles (e.g., `RJ45 Cat6 Cable`, `VLAN-10 Subnet Card`, `16GB q4_k_m GPU`, `auth.log Forensic Key`, `UFW Rulebook`, `Asyncio Loop Core`, `SPF/DKIM Loupe`, `zero_grad() Chip`, `MCP SHA-256 Pin`). Picking up an item awards `+80 XP / +30 TKN`, pops a plain-English **Knowledge Card**, and unlocks its slot in the **Collected Tool Belt**. Installing the primary tool into the faulty server rack (`RACK-A`, `FW-NODE`, `DB-01`, `MAIL-GW`, `CITADEL-CORE`) turns its LED green, draws a live cyan conduit line to `HACK TERMINAL`, and shocks active threats.
- **Cozy Learning vs. Action Arcade Pacing & Live Side-by-Side Guide:** Defaults to **Cozy Learn** (gentler enemy damage/speed so beginners can explore, collect, and read comfortably) with a 1-click **Action Arcade** toggle. Desktop `xl+` shows the **What You're Learning** card, 5-step auto-checking **Mission Guide**, **Collected Tool Belt (`X/3`)**, and **Latest Learned Card** right beside the live canvas (collapsible tab on mobile/tablet).
- **Progression & Upgrades:** Spend earned Tokens on live **Field Upgrades** (`Gauntlet +25%`, `Shield +50%`, `NEXUS-01 Rapid`, `Nano-Heal`). Defeating each Boss persists completion to SQLite (`practical_completions`), triggers **`MISSION ACCOMPLISHED!` / `LEVEL UP!`**, and unlocks Level `N + 1`.

- **Playable World Map (*The Architect's Pathway*):** Walk between all 6 floating isometric world islands (`W1` Silicon Foundry → `W6` OWASP Citadel & Spaceport) as **Muhammad Faisal Afzal ("The AI Architect")** with hovering companion drone **NEXUS-01** using `WASD`/Arrows, click/tap, or the mobile virtual joystick.
- **Walkable Isometric Sector Zones:** Each world renders an interactive `9×7` chamber featuring **Frank AI** (Command Hub hologram), glowing Mission Terminals, eBPF floor trace lines, firewall laser boundaries, corner minimap, and patrolling **Threat Entities**.
- **Command Hub, System Loadout & Knowledge Matrix:** Visit the Lahore Command Hub for branching 4-choice plain-English briefings with Frank AI, inspect equipped gear + 19 unlockable artifacts in **System Loadout**, and navigate the 5-branch constellation **Skill Tree**.
- **Inner Loop (2–10 min per contract):** Approach a terminal or boss → review the 60-second Concept Primer → engage the live **Debug Compilation Arena** alongside the real interactive lab (`sql.js`, `quickjs-emscripten`, React Flow, Three.js, deterministic verifiers) → earn an inline **S/A/B-Rank Victory Scorecard** (XP, Level, Tokens, unlocked module) + **3-axis Pareto histograms**.
- **Outer Loop (Multi-Session):** Cleared contracts unlock artifacts and Skill Tree nodes derived cleanly from SQLite WAL progress. Between sessions, **`ts-fsrs` On-Call Pager Alerts** schedule 3-minute spaced-repetition incident checks.

## 2B. Threat Entity Bestiary

| Threat Entity | Class | Weakness |
|---|---|---|
| `Prompt Injection Wyrm` | Adversarial Exploit (OWASP LLM01) | Meta-Prompt Guard & Rule of Two |
| `Rogue Agent Loop` | Infinite Recursion | Kahn's DAG Topological Sort & Circuit Breaker |
| `Indirect Poisoning Parasite` | RAG Data Contamination | Context Verification & Citation Auditing |
| `Memory Leak Glitch` | Buffer & VRAM Overflow | Memory Tiers, Paged KV & WAL Isolation |
| `BOSS: The Backprop Leviathan` | Apex Training Instability | Autograd Defense, ReLU/GELU & Gradient Clipping |

## 2C. Walkable 2D Isometric Tech HQ RPG, Hall of Fame & 4-Act Cyber Citadel

- **4 Walkable Isometric Practical RPG Floors (`client/src/arcade/` + `shared/practicalSimEngine.ts`):** Every simulator opens into a full-width 60 FPS `9×6` isometric room (`OfficeFloorGameCanvas`) where you walk **Muhammad Faisal Afzal + NEXUS-01** (`WASD`/Arrows, click/tap-to-walk, or mobile virtual joystick) past **Frank AI NPC** (clickable briefing bubble), sparking broken stations, patrolling Threat Entities, and a glowing gold waypoint chevron straight to your next objective. Press `E` (or tap `OPEN` on mobile) to focus the real hands-on workbench below:
  - **Floor 1 — IT Specialist & Hardware Rack Room** (`it-specialist-sim`) — Ticket 1: RJ45 patch + `ip addr` / `ping` + VLAN-10 static IP/DNS; Ticket 2: 16 GB GPU seat/power + `nvidia-smi` + `vllm_config.yaml` 4-bit quantization; Ticket 3: `ps aux` / `journalctl` + `optimizer.zero_grad()` patch + `systemctl restart` / `curl /health`.
  - **Floor 2 — Network & Cyber Security SOC** (`network-cyber-sim`) — Live `nmap`/`auth.log` + `ufw` firewall rules visibly deflecting crimson attack packets, `tcpdump` + VLAN 30 + TLS 1.3 encryption, and AI agent default-deny egress + `quickjs-wasm` isolation.
  - **Floor 3 — SysAdmin Odyssey NOC** (`sysadmin-odyssey-sim`) — Fix real FastAPI `async/await` event-loop block (`1850 ms → 145 ms`), CRM parameterized SQL + composite index (`1,420 → 0` leaked rows), and 20 ms Voice AudioSocket / PagedAttention YAML.
  - **Floor 4 — Phishing Forensics & Hybrid RAG Lab** (`phishing-rag-lab`) — CanIPhish-style raw `SPF`/`DKIM`/`DMARC` header inspector & URL revealer across 4 realistic emails + live 4-probe Prompt Injection & Hybrid RAG (`BM25 + pgvector + RRF + Cross-Encoder`) defense suite.
- **Persisted Practical XP, Floating Particles & Level-Up Loop:** Solving any ticket/station persists idempotently to the SQLite `practical_completions` table via `POST /api/practical/complete`, spawns floating `+XP · FIXED!` particles in the isometric room, unlocks the glowing **`NEXT →` floor elevator**, updates the live header XP bar + HUD `LVL`, and pops the **`MISSION ACCOMPLISHED!` / `LEVEL UP!` modal** (`MissionLevelUpModal`) with Faisal victory portrait, S-rank practical badge, plain-English takeaway, `Continue on Floor`, and `Next Floor →`.
- **Reusable Practical UI Shell:** `PracticalSimShell` (full-width walkable RPG canvas above the workbench + mobile `1. Guide & Scene | 2. Practical Lab` tab bar + 3-tier NEXUS-01 Signal Tracer hints), `VirtualTerminal` (safe offline shell with command history + clickable hover-to-explain chips), and `ArcadeRunDebrief`.
- **Local Top-50 Hall of Fame:** Persisted in SQLite WAL (`hall_of_fame` table) via `/api/arcade/leaderboard` and `/api/arcade/scores` with server-side score plausibility checks.
- **Friendly Career Workbench Upgrades:** `Cozy / Arcade / Hardcore` pacing modes, `100% / 125% / 150%` text scaling, **5-Tier Career Ladder** (Intern → Principal Architect / CISO), **Plug-First Hardware Lab**, **Architect Pocket Toolkit** (CIDR / VRAM / Token Cost / Glossary), and **NEXUS-01 3-Tier Signal Tracer (`[H]`)**.
- **World 4: Citadel of Cyber-Defense (Clean-Room MIT — Hands-On):** 4 interactive break-then-fix workbenches (Act 1 leaked `.env` key rotation & Passkey/Keychain config → Act 2 packet capture, TLS 1.3/SRTP & rate limiting → Act 3 live SQLi `' OR 1=1 --` & XSS `<script>` break-then-fix sandbox → Act 4 MCPTox schema hash-pinner & Rule-of-Two guardrails).

## 3. Campaign Index (6 Worlds · 19 Contracts · Parts 1–21)

| World | Code | Focus | Contracts | Sandbox / Viewport | Status |
|---|---|---|---|---|---|
| Silicon, Math & Data Forge | `W1` | Parts 1, 2, 3, 5, 6 | `1.1–1.4` (Boss: RM SOL CRM Tenant Leak) | TS + `sql.js` SQLite WASM | implemented |
| Classical ML & Neural Mechanics | `W2` | Parts 4, 7, 8 | `2.1–2.3` (Boss: 200K Hot-Path Redactor) | Deterministic TS | implemented |
| Transformer & Inference Physics | `W3` | Parts 9, 10, 19 | `3.1–3.3` (Boss: Roofline KV-Cache) | TS + lazy Three.js 3D Explorer | implemented |
| Hybrid RAG & Document Intel | `W4` | Parts 11, 19.3 | `4.1–4.3` (Boss: Zero-Hallucination Audit) | Deterministic TS | implemented |
| Multi-Agent Protocols & Voice | `W5` | Parts 12, 14–16, 21 | `5.1–5.3` (Bosses: Shadow Flow DAG + QuickJS Escape) | `@xyflow/react` + `quickjs-emscripten` | implemented |
| Red-Team CTF, RL & Unit Econ | `W6` | Parts 13, 17, 18, 20 | `6.1–6.3` (Boss: AI SaaS Unit Economics) | Deterministic TS | implemented |

## 4. Aesthetic, Audio & Accessibility

- **Visual Direction ("Industrial Orbital Blueprint"):** Matte slate-graphite (`#10141B`), anodized panels (`#171D27`), warm phosphor amber (`#F2A65A`), signal teal (`#3CC7B5`), alert vermilion (`#E85D4A`), ivory ink (`#EAE4D7`), self-hosted Space Grotesk & JetBrains Mono fonts (OFL-1.1).
- **Audio:** Procedural Web Audio API synthesizer with Master / SFX / Ambience buses, per-World filtered drone, Mute button, and iOS Safari unlock (`touchend`, `navigator.audioSession = 'playback'`, `'interrupted'` resume).
- **Accessibility & Beginner UX:** Default **Guided Mode** (skippable 3-step Welcome Tour, Hub Start-Here banner, 60-second Concept Primers with everyday analogies, tappable 40+ term Plain-English Glossary chips, 1-line slider tips, Study Coach starter questions, and post-clear Real-World Takeaways) plus 1-click **Pro / Architect Mode**. Includes mobile `1. Learn Concept | 2. Practice Lab` switcher, ≥44px touch targets, safe-area insets (`env(safe-area-inset-*)`), keyboard shortcuts `1–6` on Hub, `Reduced Motion`, `Disable Screen Shake` (WCAG 2.3.1), and `Lite Verifier Mode` for older phones.

## 5. LAN-Only Hosting & Security Rules

- Host PC binds `0.0.0.0:3000` (configurable `--port`, optional `--pin`, optional `--https-cert`/`--https-key`).
- Mobile/tablet clients poll `/api/health` every 3 s and display **Host PC Server Offline** immediately when the PC server exits.
- Zero raw server-side `exec()`/`eval()`; zero `crypto.subtle`, Service Worker, WebGPU, or `SharedArrayBuffer` dependencies over plain HTTP LAN.
