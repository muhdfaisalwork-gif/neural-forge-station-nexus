# Security Policy

## Threat Model (PC-Hosted LAN Server)

Neural Forge is designed to run on a **trusted home or lab local Wi-Fi network**, never exposed directly to the public internet.

Built-in controls:
- **Zero raw server-side code execution:** All player Python, SQL, and JS snippets execute inside client-side Web Workers (`pyodide`, `sql.js`, `quickjs-emscripten`) or deterministic TypeScript verifiers.
- **Optional 6-digit LAN Pairing PIN (`--pin`):** Protects saves on shared Wi-Fi networks using server-side `node:crypto` scrypt-hashed PIN verification and `HttpOnly; SameSite=Lax` cookies (no browser `crypto.subtle` required).
- **Origin verification & rate limiting:** State-mutating API endpoints validate local `Origin`/`Host` headers and enforce Fastify rate limits.
- **Strict local CSP & security headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and CSP restricted to `'self'` (plus `'wasm-unsafe-eval'` for WASM sandboxes).
- **No secrets in repo:** Sanitized resource catalogs strip all query tokens (`mcp_token=`, etc.) and exclude untrusted links.

## Reporting a Vulnerability

Please report security issues privately through the repository maintainer's security contact before opening a public issue. Include reproduction steps, Node version, OS, and expected vs actual behavior.
