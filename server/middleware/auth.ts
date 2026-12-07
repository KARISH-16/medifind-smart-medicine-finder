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

async function isTokenRevoked(revocationKey: string): Promise<boolean> {
  try {
    const result = await getDb().query(
      'SELECT 1 FROM revoked_tokens WHERE jti = $1 LIMIT 1',
      [revocationKey]
    );
    return (result.rowCount ?? 0) > 0;
  } catch {
    return false;
  }
}

export async function revokeAuthToken(token: string): Promise<void> {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded || !decoded.userId) return;
    const key = getTokenRevocationKey(token, decoded);
    const expiresAt =
      typeof decoded.exp === 'number'
        ? new Date(decoded.exp * 1000).toISOString()
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await getDb().query(
      `INSERT INTO revoked_tokens (jti, user_id, expires_at)
       VALUES ($1,$2,$3)
       ON CONFLICT (jti) DO NOTHING`,
      [key, decoded.userId, expiresAt]
    );
    await getDb().query(
      `DELETE FROM revoked_tokens WHERE expires_at < $1`,
      [new Date().toISOString()]
    );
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

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded || !decoded.userId || !decoded.role) return null;
    if (await isTokenRevoked(getTokenRevocationKey(token, decoded))) {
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

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const decoded = await verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' });
    return;
  }

  try {
    const result = await getDb().query<{
      id: string;
      role: 'patient' | 'pharmacy' | 'admin';
      email: string;
      name: string;
      phone: string;
      district: string;
      locality: string;
    }>(
      'SELECT id, role, email, name, phone, district, locality FROM users WHERE id = $1',
      [decoded.userId]
    );
    const userRow = result.rows[0];

    if (!userRow) {
      res.status(401).json({ error: 'Account not found. Please sign in again.' });
      return;
    }

    req.authUser = userRow;
    next();
  } catch (error) {
    next(error);
  }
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
