# Game Design Document — Neural Forge: Station Nexus

**License:** MIT | **Platforms:** Windows, macOS, Linux (host PC) + Android, iOS, iPadOS (LAN browser) | **Engine:** React 19 + Vite + PixiJS v8 + lazy Three.js + React Flow + SQLite WASM (`sql.js`) + QuickJS-WASM + Node.js (`node:sqlite` + Fastify)

## 1. Player Promise

You are the Principal AI Systems Architect aboard **Station Nexus**. Diagnose stalling memory tiers, stabilize exploding gradients, isolate multi-tenant SQL leaks, tune Transformer KV caches, wire cycle-free agent DAGs, and survive red-team CTF drills — all in tactile, touch-friendly engineering simulations hosted exclusively on your own PC over Wi-Fi.

## 2. Core Loop & 2D Isometric RPG Systems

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

## 2C. Dual-Mode Arcade Hub, Hall of Fame & 4-Act Cyber Citadel

- **4 Classic Playable Arcade Cabinets (`client/src/arcade/`):**
  - **Super Architect Bros** (Mario-style platformer with 100 ms coyote time, 110 ms jump buffering, variable jump height, `?` Compute Blocks, Debug Pipe, and Boss Bridge patch switch).
  - **Sandbox Bros** (Snow Bros-style Containment Tower arena — freeze enemies into Firecracker Sandbox Spheres and kick to chain-crush waves).
  - **Latency Rush** (Sonic-style streaming runner — Async/KV speed pads, `20 ms AudioSocket` gates, VAD barge-in springs, and token scatter on hit).
  - **Cut the Prompt & RAG Tower Defense** (wire-defusal mini-game + BM25/pgvector/RRF/Cross-Encoder tower lane).
- **4-Layer Arcade Learning Loop (embedded in every cabinet):**
  1. **Visual Legend** (`ArcadeLearningBar`) — open by default on desktop in Cozy mode, collapsed on mobile `<640px`, explaining every icon in plain English.
  2. **Live NEXUS-01 Field Note Ticker** — updates dynamically on token pickups, enemy stomps, freezes, speed pads, gates, spikes, wire cuts, and tower deploys.
  3. **2-Step Answer-to-Power-Up Quiz Overlay** (`ArcadeQuizOverlay`) — pauses action, shows a plain-English **Why This Matters** explanation (right or wrong), never auto-closes, and resumes on **Continue Playing →** (`Enter`/`Space`).
  4. **Post-Run Learning Debrief** (`ArcadeRunDebrief`) — lists every concept seen/nailed/to review with 1-click links to the matching Deep Lab mission and Pocket Glossary.
- **Local Top-50 Hall of Fame:** Persisted in SQLite WAL (`hall_of_fame` table) via `/api/arcade/leaderboard` and `/api/arcade/scores` with server-side score plausibility checks.
- **Friendly Career Workbench Upgrades:** `Cozy / Arcade / Hardcore` pacing modes, `100% / 125% / 150%` text scaling, **5-Tier Career Ladder** (Intern → Principal Architect / CISO), **Plug-First Hardware Lab**, **Architect Pocket Toolkit** (CIDR / VRAM / Token Cost / Glossary), and **NEXUS-01 3-Tier Signal Tracer (`[H]`)**.
- **World 4: Citadel of Cyber-Defense (Clean-Room MIT):** 4-Act progression from Cyber Hygiene & Passkeys (Act 1) → Phishing & MITM (Act 2) → SQLi & XSS (Act 3) → OWASP Agentic Citadel (Act 4).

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
