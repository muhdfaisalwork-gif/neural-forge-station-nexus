# Third-Party Notices

**Neural Forge: Station Nexus** itself is licensed under the [MIT License](./LICENSE).
All bundled runtime libraries and fonts use permissive open-source licenses. Zero GPL code, proprietary assets, or piracy links are included in this repository or its built bundle.

## Runtime & Build Dependencies

| Package | License | Role |
|---|---|---|
| `react`, `react-dom` | MIT | UI runtime |
| `vite`, `@vitejs/plugin-react` | MIT | Dev server & production bundler |
| `typescript` | Apache-2.0 | Static typing (build-time only) |
| `tailwindcss`, `@tailwindcss/vite` | MIT | Utility styling |
| `pixi.js` | MIT | 2.5D Orbital Station Hub & high-count 2D simulation rendering |
| `@xyflow/react` | MIT | Shadow Flow agent-orchestration DAG canvas |
| `three` | MIT | Optional lazy-loaded World 3 3D Transformer Explorer |
| `zustand` | MIT | State management |
| `motion` | MIT | UI motion & spring transitions |
| `lucide-react` | ISC | Vector iconography |
| `sql.js` | MIT | Client-side SQLite WebAssembly sandbox (SQLite itself is public domain) |
| `quickjs-emscripten` | MIT | Client-side capability-isolated JavaScript sandbox |
| `ts-fsrs` | MIT | Spaced-repetition scheduler for On-Call Pager drills |
| `codemirror`, `@codemirror/*` | MIT | Touch-friendly code editor |
| `fastify`, `@fastify/static`, `@fastify/cookie`, `@fastify/rate-limit` | MIT | PC-hosted LAN server |
| `qrcode` | MIT | Terminal & in-game LAN QR code generation |
| `zod` | MIT | Runtime schema validation |
| `@fontsource/space-grotesk` | SIL OFL-1.1 | Self-hosted display font |
| `@fontsource/jetbrains-mono` | SIL OFL-1.1 | Self-hosted monospace font |
| `vitest` | MIT | Unit & verifier test runner (dev-only) |
| `@playwright/test` | Apache-2.0 | Browser E2E test runner (dev-only) |

## Optional Separately-Downloaded Component (MPL-2.0)

| Component | License | Isolation |
|---|---|---|
| **Pyodide** (`scripts/fetch-pyodide.mjs`) | MPL-2.0 | Downloaded unmodified into `client/public/vendor/pyodide/` (gitignored). Kept completely separate from MIT application source files per MPL-2.0 Section 3 file-level copyleft rules. |

When Pyodide is not downloaded locally, Neural Forge runs cleanly in **Lite Verifier Mode** using deterministic client-side TypeScript verifiers.

## Node.js Built-in Runtime

- `node:sqlite` (`DatabaseSync`, Stability 1.2 RC in Node >=25.7) — ships with Node.js (MIT). SQLite itself is in the public domain.
- `node:crypto` & `node:os` — ship with Node.js (MIT).
