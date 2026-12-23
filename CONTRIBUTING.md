# Contributing to Neural Forge: Station Nexus

Thank you for helping keep **Neural Forge** open-source, tactile, cross-OS, and free of bloat.

## Development Workflow

1. Requires **Node.js >= 25.7** (uses built-in `node:sqlite`).
2. Install dependencies:
   - Windows PowerShell: `npm.cmd install`
   - macOS / Linux: `npm install`
3. Run checks before opening a PR:
   - Typecheck: `npm run typecheck` (Windows PS: `npm.cmd run typecheck`)
   - Unit & verifier tests: `npm run test`
   - Build: `npm run build`
   - E2E tests: `npm run test:e2e`

## Design & Security Rules

- **No raw server-side `exec()` or `eval()`** on player input — all untrusted execution belongs inside client-side WASM/Web Workers or deterministic TypeScript verifiers.
- **No external CDN calls at runtime** — fonts, WASM, and assets must load from the host PC server on an offline LAN.
- **Plain HTTP LAN compatibility** — never require `window.crypto.subtle`, `navigator.serviceWorker`, `SharedArrayBuffer`, or `navigator.gpu` for core gameplay.
- **Open-source license hygiene** — only add MIT, ISC, BSD, Apache-2.0, or OFL-1.1 dependencies. Do not commit secrets, tokens, or proprietary assets.
- **Accessibility** — maintain >=44px touch targets, safe-area padding, keyboard focusability, and respect `Reduced Motion` / `Disable Shake`.

## License

Contributions are licensed under the [MIT License](./LICENSE).
