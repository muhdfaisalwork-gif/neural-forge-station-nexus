import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

const SESSION_COOKIE = 'nf_session';

export interface SecurityConfig {
  pinRequired: boolean;
  pinSalt: string | null;
  pinHash: Buffer | null;
}

export function createSecurityConfig(rawPin: string | undefined): SecurityConfig {
  const pin = (rawPin ?? '').trim();
  if (!pin) {
    return { pinRequired: false, pinSalt: null, pinHash: null };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 32);
  return { pinRequired: true, pinSalt: salt, pinHash: hash };
}

export function verifyPin(config: SecurityConfig, candidate: string): boolean {
  if (!config.pinRequired || !config.pinSalt || !config.pinHash) return true;
  const candidateHash = crypto.scryptSync(candidate.trim(), config.pinSalt, 32);
  if (candidateHash.length !== config.pinHash.length) return false;
  return crypto.timingSafeEqual(candidateHash, config.pinHash);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function getSessionCookie(req: FastifyRequest): string | undefined {
  return req.cookies?.[SESSION_COOKIE];
}

export function setSessionCookie(reply: FastifyReply, token: string, isHttps: boolean): void {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function isLocalOrLanOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true; // non-browser CLI or same-origin navigation without Origin header
  try {
    const o = new URL(origin);
    if (host && o.host === host) return true;
    const h = o.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
    const parts = h.split('.').map(Number);
    if (parts.length === 4 && parts.every((n) => !Number.isNaN(n) && n >= 0 && n <= 255)) {
      if (parts[0] === 10) return true;
      if (parts[0] === 192 && parts[1] === 168) return true;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function applySecurityHeaders(reply: FastifyReply): void {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'SAMEORIGIN');
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval' blob:",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "worker-src 'self' blob:",
      "media-src 'self' blob:",
      "object-src 'none'",
      "frame-ancestors 'self'",
    ].join('; '),
  );
}
