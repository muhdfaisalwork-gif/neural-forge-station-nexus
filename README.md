# Neural Forge: Station Nexus

[![License: MIT](https://img.shields.io/badge/License-MIT-F2A65A.svg)](./LICENSE)
[![Node.js >= 25.7](https://img.shields.io/badge/Node.js-%3E%3D25.7-3CC7B5.svg)](https://nodejs.org/)
[![Offline LAN First](https://img.shields.io/badge/Mode-PC--Hosted%20LAN-5CA4EA.svg)](#cross-os-quick-start)

An open-source (**MIT**), cross-OS **AI Engineering Learning Game** hosted locally on your PC over Wi-Fi/LAN.
Play on **Windows, macOS, and Linux** — and on **Android, iOS, and iPadOS** phones or tablets over the same local Wi-Fi **only while your PC server is running**.

**Zero cloud accounts. Zero external CDNs at runtime. Zero raw server-side code execution.**

---

## Highlights

- **Beginner-Friendly Learning Loop (`Learn → Practice → Understand Why`):**
  - **3-Step Skippable Welcome Guide** (always re-openable from the `? Guide` button) and a live **Guided / Pro Mode** toggle persisted in SQLite.
  - **60-Second Concept Primers** on all 19 missions featuring an everyday analogy, 3 key takeaways, control guidance, and a **Real-World Takeaway** card upon clearing.
  - **46-Term Plain-English Glossary** accessible via tappable inline chips inside missions and a searchable **Learning Library** (`Glossary` tab + `180` curated open-source resources).
  - **Mobile-First Flow (`<640px`):** Dedicated `1. Learn Concept | 2. Practice Lab` pill switcher with `≥44px` touch targets and zero horizontal overflow.
  - **4 Practical Simulators (Zero MCQs):** Hands-on **IT Specialist & Hardware Rack Sim**, **Network & Cyber Security Sim** (live UFW/VLAN/TLS topology + CLI), **SysAdmin Odyssey: AI Desk** (FastAPI async, SQL tenant leak/index, 20 ms Voice YAML), and **Phishing Forensics & Hybrid RAG Lab** (raw SPF/DKIM/DMARC headers + live 4-probe suite), each with an animated 2D visual scene, hover-to-explain CLI command chips, and step-by-step Instruction Guide.
  - **4-Act Interactive Cyber Citadel:** Real break-then-fix workbenches (leaked key rotation, packet capture & TLS 1.3, live SQLi/XSS exploit-then-patch sandbox, MCP schema hash-pinning).
  - **Guided Hints & Study Coach:** 3-tier Socratic hint ladder (`Gentle Nudge`, `Direction`, `Near-Solution`), automatic coaching nudge after 2 failed tries, one-tap starter prompts, and optional BYOK tutor hook.
- **2.5D Orbital Station Hub:** Interactive 6-bay blueprint map powered by **PixiJS v8** with an animated **SVG Orbital Blueprint** fallback, live mastery telemetry, and optical conduits.
- **Learning Science Systems:**
  - Zachtronics-style **3-axis Pareto histograms** with plain-English legends (`Your Run`, `Target`, `Typical Runs`).
  - **Abstraction Ladder** module unlocks persisted across sessions.
  - **ECD stealth telemetry** with downloadable **xAPI-SG JSON** export (`/api/export/xapi`).
  - **`ts-fsrs` On-Call Pager** spaced-repetition drills (`Review Soon`, `Tricky`, `Got It`, `Easy!`).
- **Real Client-Side Sandboxes:** Deterministic TypeScript verifiers paired with **SQLite WASM (`sql.js`)**, **QuickJS-WASM (`quickjs-emscripten`)**, **React Flow DAG wiring (`@xyflow/react`)**, lazy-loaded **Three.js 3D Transformer Explorer**, **CodeMirror 6**, and optional local **Pyodide** (`scripts/fetch-pyodide.mjs`).
- **PC-Hosted LAN-Only Security:** Binds `0.0.0.0` locally, prints a terminal ASCII QR code + LAN URL, enforces LAN-origin CSRF guards, supports optional **6-digit PIN pairing** and local **HTTPS**, auto-switches ports (`3000`–`3020`) if busy, and immediately locks mobile/tablet clients to **Host PC Server Offline** when the PC server stops.
- **Industrial Orbital Blueprint Aesthetic & Game Feel:** Matte slate-graphite, anodized panels, amber/teal/vermilion telemetry, self-hosted **Space Grotesk** & **JetBrains Mono** fonts (SIL OFL-1.1), `60 Hz` fixed-timestep loop, trauma shake, hit-stop, procedural Web Audio SFX/ambience (iOS Safari unlock + Master/SFX/Ambience sliders + Mute), and `Reduced Motion` / `Disable Shake` toggles.

---

## Campaign Curriculum (6 Worlds · 19 Missions · Parts 1–21)

| World | Course Parts | Missions |
| --- | --- | --- |
| **W1 — Silicon, Math & Data Forge** | Parts 1, 2, 3, 5, 6 | `1.1` Memory Hierarchy Profiler · `1.2` Gradient Descent Terrain Surfer · `1.3` Async Concurrency Router · `1.4` **BOSS:** RM SOL CRM Tenant Leak *(SQLite WASM)* |
| **W2 — Classical ML & Neural Mechanics** | Parts 4, 7, 8 | `2.1` Fraud & Data-Leakage Trap · `2.2` Backprop Gradient Flow Debugger · `2.3` **BOSS:** Hot-Path Log Redactor |
| **W3 — Transformer & Inference Physics** | Parts 9, 10, 19 | `3.1` BPE Tokenizer Forge · `3.2` Causal Attention Matrix Lab *(+ lazy 3D Three.js Explorer)* · `3.3` **BOSS:** Roofline & KV-Cache Tuning |
| **W4 — Hybrid RAG & Document Intel** | Parts 11, 19.3 | `4.1` Chunk & Overlap Slicer · `4.2` Hybrid BM25 + Dense RRF Lab · `4.3` **BOSS:** Zero-Hallucination Citation Auditor |
| **W5 — Multi-Agent Protocols & Voice** | Parts 12, 14, 15, 16, 21 | `5.1` **BOSS:** Shadow Flow DAG Orchestrator *(React Flow)* · `5.2` Shadow Voice Latency & Barge-In · `5.3` **BOSS:** Expression Sandbox Escape *(QuickJS-WASM)* |
| **W6 — Red-Team CTF, RL & Unit Econ** | Parts 13, 17, 18, 20 | `6.1` Dual-Sided Nexus CTF · `6.2` Tabular Q-Learning Corridor Lab · `6.3` **BOSS:** AI SaaS Unit Economics |

---

## Tech Stack & Architecture

| Layer | Technologies |
| --- | --- |
| **Client UI & Engine** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Zustand, PixiJS v8 (+ animated SVG fallback), Motion, Lucide React, self-hosted `@fontsource/space-grotesk` & `@fontsource/jetbrains-mono` |
| **Interactive Sandboxes** | `sql.js` (SQLite WASM Web Worker), `quickjs-emscripten` (QuickJS-WASM Web Worker), `@xyflow/react`, lazy-loaded `three` (3D Attention Tower), CodeMirror 6, optional self-hosted Pyodide |
| **PC-Hosted LAN Server** | Fastify v5, Node.js `>=25.7` built-in `node:sqlite` (WAL mode), `@fastify/cookie`, `@fastify/rate-limit`, `@fastify/static`, Zod, `qrcode`, LAN origin guard, optional 6-digit PIN & HTTPS |
| **Learning & Audio** | `ts-fsrs` spaced repetition, xAPI-SG telemetry export, procedural Web Audio API synthesizer, `60 Hz` fixed-timestep game loop |
| **Testing** | Vitest (unit, verifier, learning content, & server API tests) and Playwright (desktop `1280×800`, tablet `768×1024`, mobile `390×844` E2E + visual audits) |

---

## Cross-OS Quick Start

### Requirements
- **Host PC (Windows / macOS / Linux):** [Node.js](https://nodejs.org/) **>= 25.7** (uses built-in `node:sqlite` — zero native C++ build steps required).
- **Phone / Tablet (Android / iOS / iPadOS):** Any modern browser (Chrome, Safari, Firefox, Edge) connected to the **same Wi-Fi network** as your PC.

### Windows (Double-Click or PowerShell)
Double-click `start.bat` (recommended — sets UTF-8 QR output, handles PowerShell `ExecutionPolicy`, cleanly restarts any older Neural Forge server holding port `3000`, and opens your browser).

Or run from PowerShell:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start.ps1
```

If installing dependencies or rebuilding manually on Windows, prefer `corepack.cmd pnpm`:
```powershell
corepack.cmd pnpm install
corepack.cmd pnpm run build
```

> **Firewall tip:** If Windows Defender Firewall prompts on first launch, allow Node.js on **Private networks** only so phones/tablets on your home Wi-Fi can reach port `3000`. If port `3000` is occupied by another app, the server automatically switches to the next free port (`3001`–`3020`).

### macOS / Linux
```bash
pnpm install        # or: npm install
pnpm run build      # or: npm run build
chmod +x start.sh
./start.sh
```
> If your firewall is enabled, allow incoming TCP port `3000` on your local Wi-Fi network interface only.

### Connect a Phone or Tablet
1. Keep the server running on your PC.
2. Scan the QR code displayed in the terminal or click **Phone/LAN** in the top navigation bar.
3. Stop the PC server (`Ctrl+C` or close the launcher window) to immediately end remote LAN play — connected mobile/tablet sessions cleanly display **Host PC Server Offline**.

### Optional CLI Flags & Scripts
```bash
# Custom port, 6-digit pairing PIN, no auto-open browser
node dist/server/server/index.js --port 3001 --pin 482910 --no-open

# Fail instead of auto-switching if the requested port is busy
node dist/server/server/index.js --port 3000 --strict-port

# Optional local HTTPS (e.g., via mkcert) for secure LAN contexts
node dist/server/server/index.js --https-cert certs/lan.pem --https-key certs/lan-key.pem

# Optional: download Pyodide locally (MPL-2.0, unmodified static vendor bundle)
node scripts/fetch-pyodide.mjs
```

---

## Verification Commands

```bash
pnpm run typecheck   # Type-check client & server TypeScript
pnpm run test        # Run Vitest suite (verifiers, learning content, FSRS, LAN server & DB)
pnpm run build       # Production Vite client build + server TypeScript compile
pnpm run test:e2e    # Playwright E2E suite across desktop, tablet & mobile viewports
```

---

## Documentation & License

- [Game Design Document](./docs/GDD.md)
- [Security Threat Model](./SECURITY.md)
- [Third-Party Notices & License Hygiene](./THIRD_PARTY_NOTICES.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [MIT License](./LICENSE)
