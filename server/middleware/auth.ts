import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { getDb } from '../database/db.ts';

export const COOKIE_NAME = 'medifind_session';

// In-memory cryptographic fallback when JWT_SECRET is not provided via environment
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_FALLBACK_SECRET;
}

export interface AuthTokenPayload {
  userId: string;
  role: 'patient' | 'pharmacy' | 'admin';
  email: string;
  jti?: string;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    id: string;
    role: 'patient' | 'pharmacy' | 'admin';
    email: string;
    name: string;
    phone: string;
    district: string;
    locality: string;
  };
}

function getTokenRevocationKey(token: string, decoded: AuthTokenPayload): string {
  if (decoded.jti && typeof decoded.jti === 'string' && decoded.jti.trim()) {
    return decoded.jti.trim();
  }
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isTokenRevoked(revocationKey: string): boolean {
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT 1 FROM revoked_tokens WHERE jti = ? LIMIT 1')
      .get(revocationKey);
    return Boolean(row);
  } catch {
    return false;
  }
}

export function revokeAuthToken(token: string): void {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded || !decoded.userId) return;
    const key = getTokenRevocationKey(token, decoded);
    const expiresAt =
      typeof decoded.exp === 'number'
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const db = getDb();
    db.prepare(
      'INSERT OR IGNORE INTO revoked_tokens (jti, user_id, expires_at) VALUES (?, ?, ?)'
    ).run(key, decoded.userId, expiresAt);
    db.prepare(
      "DELETE FROM revoked_tokens WHERE expires_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
    ).run();
  } catch {
    // Token is already invalid or expired; no revocation record needed
  }
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const jti = payload.jti || crypto.randomUUID();
  return jwt.sign({ userId: payload.userId, role: payload.role, email: payload.email, jti }, getJwtSecret(), {
    expiresIn: '7d',
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded || !decoded.userId || !decoded.role) return null;
    if (isTokenRevoked(getTokenRevocationKey(token, decoded))) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;

  if (isHttps) {
    // Emit Partitioned attribute cleanly for embedded HTTPS preview iframes
    const parts = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
      'HttpOnly',
      'Secure',
      'SameSite=None',
      'Partitioned',
    ];
    res.append('Set-Cookie', parts.join('; '));
  } else {
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeMs,
    });
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
  if (isHttps) {
    res.append(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'lax', path: '/' });
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function csrfGuard(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  // If cookie is present, verify custom header or same-origin host match
  const hasCookie = Boolean(req.cookies?.[COOKIE_NAME]);
  if (!hasCookie) {
    next();
    return;
  }

  const customHeader = req.get('X-Requested-With');
  if (customHeader === 'MediFind') {
    next();
    return;
  }

  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
  const originHeader = req.get('origin') || req.get('referer') || '';
  if (originHeader && expectedHost) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (originHost === expectedHost) {
        next();
        return;
      }
    } catch {
      // fall through to 403
    }
  }

  res.status(403).json({ error: 'CSRF validation failed. Missing valid request origin or header.' });
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' });
    return;
  }

  const db = getDb();
  const userRow = db
    .prepare('SELECT id, role, email, name, phone, district, locality FROM users WHERE id = ?')
    .get(decoded.userId) as
    | {
        id: string;
        role: 'patient' | 'pharmacy' | 'admin';
        email: string;
        name: string;
        phone: string;
        district: string;
        locality: string;
      }
    | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'Account not found. Please sign in again.' });
    return;
  }

  req.authUser = userRow;
  next();
}

export function requireRole(...roles: Array<'patient' | 'pharmacy' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Access denied for your account role.' });
      return;
    }
    next();
  };
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});
