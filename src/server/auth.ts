import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getPermissionsForRole, hasPermission } from '../lib/erpRules.ts';
import type { AuthUser, Permission, UserRole } from '../types/erp.ts';
import { db } from './db.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface TokenPayload {
  uid: number;
  email: string;
  role: UserRole;
  exp: number;
}

export function createAuthToken(user: { id: number; email: string; role: UserRole }): string {
  const payload: TokenPayload = {
    uid: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload || typeof payload.uid !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, email, full_name, role, staff_id, student_id, must_change_password, active
       FROM users WHERE id = ?`
    )
    .get(payload.uid) as
    | {
        id: number;
        email: string;
        full_name: string;
        role: UserRole;
        staff_id: number | null;
        student_id: number | null;
        must_change_password: number;
        active: number;
      }
    | undefined;

  if (!row || row.active !== 1) {
    res.status(401).json({ error: 'Account inactive or not found.' });
    return;
  }

  req.authUser = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    staffId: row.staff_id,
    studentId: row.student_id,
    mustChangePassword: row.must_change_password === 1,
    permissions: getPermissionsForRole(row.role),
  };
  next();
}

export function requirePermission(permission: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasPermission(req.authUser.role, permission)) {
      res.status(403).json({
        error: `Access denied. Role "${req.authUser.role}" lacks permission "${permission}".`,
      });
      return;
    }
    next();
  };
}
