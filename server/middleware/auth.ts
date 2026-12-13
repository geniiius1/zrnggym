import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { SESSION_COOKIE_NAME, SESSION_SECRET, SESSION_TTL_DAYS, TRUST_PROXY } from '../config';
import { getDb } from '../db/database';

export interface AuthAdmin {
  id: number;
  full_name: string;
  username: string;
  email: string;
  role: 'owner' | 'admin';
  specialty: string;
  avatar_filename?: string;
  is_active: number;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthAdmin;
      sessionTokenHash?: string;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(rawToken).digest('hex');
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function isSecureRequest(req?: Request): boolean {
  if (!req) return TRUST_PROXY;
  if (req.secure) return true;
  if (TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https') {
    return true;
  }
  return false;
}

export function createSessionForAdmin(res: Response, adminId: number, req?: Request): void {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    adminId,
    expiresAt,
  );
  db.prepare("UPDATE admins SET last_login_at = datetime('now') WHERE id = ?").run(adminId);

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSession(req: Request, res: Response): void {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    const db = getDb();
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
  });
}

export function resolveSessionAdmin(req: Request): AuthAdmin | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const db = getDb();

  const row = db
    .prepare(
      `SELECT a.id, a.full_name, a.username, a.email, a.role, a.specialty, a.avatar_filename, a.is_active, s.expires_at
       FROM sessions s
       JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as (AuthAdmin & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now() || row.is_active !== 1) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  req.sessionTokenHash = tokenHash;
  return {
    id: row.id,
    full_name: row.full_name,
    username: row.username,
    email: row.email,
    role: row.role,
    specialty: row.specialty,
    avatar_filename: row.avatar_filename || '',
    is_active: row.is_active,
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const admin = resolveSessionAdmin(req);
  if (!admin) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  req.admin = admin;
  next();
}

export function requireOwner(req: Request, res: Response, next: NextFunction): void {
  if (!req.admin) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.admin.role !== 'owner') {
    res.status(403).json({ error: 'Only the Gym Owner admin can perform this action.' });
    return;
  }
  next();
}

