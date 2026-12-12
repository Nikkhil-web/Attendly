import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import argon2 from 'argon2';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { sendPasswordResetEmail } from './mailer.js';

export const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } } });
const resetLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false });
const genericFailure = () => new AppError('Unable to authenticate with the supplied credentials', 401, 'AUTH_FAILED');
const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const dummyPasswordHash = argon2.hash(randomBytes(32).toString('hex'), { type: argon2.argon2id });
const passwordSchema = z.string().min(12).max(128)
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[0-9]/, 'Password must include a number');
const cookieOptions = `Path=/api/v1/auth; HttpOnly; SameSite=${env.AUTH_COOKIE_SAME_SITE[0]?.toUpperCase()}${env.AUTH_COOKIE_SAME_SITE.slice(1)}${env.AUTH_COOKIE_SECURE === 'true' ? '; Secure' : ''}`;

function setRefreshCookie(res: Response, token: string, maxAge: number) {
  res.setHeader('Set-Cookie', `${env.AUTH_COOKIE_NAME}=${token}; ${cookieOptions}; Max-Age=${maxAge}`);
}
function clearRefreshCookie(res: Response) {
  res.setHeader('Set-Cookie', `${env.AUTH_COOKIE_NAME}=; ${cookieOptions}; Max-Age=0`);
}
function refreshCookie(req: Request): string | undefined {
  const prefix = `${env.AUTH_COOKIE_NAME}=`;
  const value = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return value ? decodeURIComponent(value.slice(prefix.length)) : undefined;
}
function signAccessToken(payload: { sub: string; role: string; sid: string }): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + env.ACCESS_TOKEN_TTL_SECONDS })).toString('base64url');
  const input = `${header}.${body}`;
  const signature = createHmac('sha256', env.ACCESS_TOKEN_SECRET).update(input).digest('base64url');
  return `${input}.${signature}`;
}
function verifyAccessToken(token: string): { sub: string; role: string; sid: string } {
  const [header, body, signature] = token.split('.');
  if (!header || !body || !signature) throw genericFailure();
  const expected = createHmac('sha256', env.ACCESS_TOKEN_SECRET).update(`${header}.${body}`).digest();
  let received: Buffer;
  try { received = Buffer.from(signature, 'base64url'); } catch { throw genericFailure(); }
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw genericFailure();
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as { sub?: string; role?: string; sid?: string; exp?: number };
  if (!payload.sub || !payload.role || !payload.sid || !payload.exp || payload.exp <= Date.now() / 1000) throw genericFailure();
  return { sub: payload.sub, role: payload.role, sid: payload.sid };
}
function requestDetails(req: Request) {
  return { ipAddress: req.ip ?? null, userAgent: req.get('user-agent')?.slice(0, 500) ?? null };
}
async function createSession(userId: string, req: Request, familyId = randomBytes(16).toString('hex')) {
  const token = randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  const session = await prisma.refreshSession.create({ data: {
    familyId, userId, tokenHash: hashToken(token), expiresAt, ...requestDetails(req),
  } });
  return { token, session, expiresAt };
}
async function auditLogin(emailNormalized: string, succeeded: boolean, req: Request, failureCode?: string, userId?: string) {
  await prisma.loginAttempt.create({ data: { emailNormalized, succeeded, ...requestDetails(req), ...(failureCode ? { failureCode } : {}) } });
  await prisma.authAuditEvent.create({ data: {
    action: succeeded ? 'LOGIN_SUCCESS' : failureCode === 'LOCKED' ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILURE',
    emailNormalized,
    ...requestDetails(req),
    ...(userId ? { userId } : {}),
    ...(failureCode ? { details: { failureCode } } : {}),
  } });
}
function publicUser(user: { id: string; email: string; role: string; status: string }) {
  return { id: user.id, email: user.email, role: user.role, status: user.status };
}
function respondWithSession(res: Response, user: { id: string; email: string; role: string; status: string }, session: { token: string; session: { id: string }; expiresAt: Date }) {
  setRefreshCookie(res, session.token, env.REFRESH_TOKEN_TTL_DAYS * 86_400);
  return res.json({ success: true, data: { user: publicUser(user), accessToken: signAccessToken({ sub: user.id, role: user.role, sid: session.session.id }), expiresAt: session.expiresAt.toISOString() } });
}

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const input = z.object({ email: z.string().email().max(320), password: z.string().min(1).max(1024) }).parse(req.body);
    const emailNormalized = normalizeEmail(input.email);
    const user = await prisma.user.findUnique({ where: { emailNormalized } });
    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      await auditLogin(emailNormalized, false, req, 'LOCKED', user.id);
      throw genericFailure();
    }
    const valid = user
      ? await argon2.verify(user.passwordHash, input.password).catch(() => false)
      : await argon2.verify(await dummyPasswordHash, input.password).catch(() => false);
    if (!user || !valid || user.status !== 'ACTIVE' || !user.emailVerifiedAt) {
      const failureCode = user?.status !== 'ACTIVE' || !user.emailVerifiedAt ? 'INACTIVE' : 'INVALID_CREDENTIALS';
      await auditLogin(emailNormalized, false, req, failureCode, user?.id);
      if (user && user.status === 'ACTIVE') {
        const failedLoginCount = user.failedLoginCount + 1;
        const lockedUntil = failedLoginCount >= 5 ? new Date(Date.now() + Math.min(60, 5 * 2 ** Math.min(failedLoginCount - 5, 4)) * 60_000) : null;
        await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount, lockedUntil } });
        if (lockedUntil) await prisma.authAuditEvent.create({ data: { action: 'ACCOUNT_LOCKED', userId: user.id, emailNormalized, ...requestDetails(req), details: { lockedUntil: lockedUntil.toISOString() } } });
      }
      throw genericFailure();
    }
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
    await auditLogin(emailNormalized, true, req, undefined, user.id);
    return respondWithSession(res, user, await createSession(user.id, req));
  } catch (error) { return next(error); }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const raw = refreshCookie(req);
    if (!raw) throw genericFailure();
    const existing = await prisma.refreshSession.findUnique({ where: { tokenHash: hashToken(raw) }, include: { user: true } });
    if (!existing) throw genericFailure();
    if (existing.revokedAt) {
      await prisma.refreshSession.updateMany({ where: { familyId: existing.familyId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'reuse_detected' } });
      clearRefreshCookie(res);
      throw genericFailure();
    }
    if (existing.expiresAt <= new Date() || existing.user.status !== 'ACTIVE' || !existing.user.emailVerifiedAt) {
      await prisma.refreshSession.update({ where: { id: existing.id }, data: { revokedAt: new Date(), revokeReason: 'expired_or_inactive' } });
      clearRefreshCookie(res);
      throw genericFailure();
    }
    const rotated = await prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshSession.updateMany({ where: { id: existing.id, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'rotated', lastUsedAt: new Date() } });
      if (revoked.count !== 1) throw genericFailure();
      const token = randomBytes(48).toString('base64url');
      const session = await tx.refreshSession.create({ data: { familyId: existing.familyId, userId: existing.userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000), ...requestDetails(req) } });
      return { token, session, expiresAt: session.expiresAt };
    });
    return respondWithSession(res, existing.user, rotated);
  } catch (error) { return next(error); }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const raw = refreshCookie(req);
    if (raw) await prisma.refreshSession.updateMany({ where: { tokenHash: hashToken(raw), revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'logout' } });
    clearRefreshCookie(res);
    return res.json({ success: true, data: { loggedOut: true } });
  } catch (error) { return next(error); }
});

authRouter.post('/logout-all', async (req, res, next) => {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw genericFailure();
    const claims = verifyAccessToken(token);
    await prisma.refreshSession.updateMany({ where: { userId: claims.sub, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'logout_all' } });
    clearRefreshCookie(res);
    return res.json({ success: true, data: { loggedOut: true } });
  } catch (error) { return next(error); }
});

authRouter.get('/me', async (req, res, next) => {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw genericFailure();
    const claims = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || user.status !== 'ACTIVE') throw genericFailure();
    const permissions = await prisma.rolePermission.findMany({ where: { role: user.role }, select: { permissionKey: true } });
    return res.json({ success: true, data: { user: publicUser(user), permissions: permissions.map((p) => p.permissionKey) } });
  } catch (error) { return next(error); }
});

authRouter.post('/forgot-password', resetLimiter, async (req, res, next) => {
  try {
    const input = z.object({ email: z.string().email().max(320) }).parse(req.body);
    const emailNormalized = normalizeEmail(input.email);
    const user = await prisma.user.findUnique({ where: { emailNormalized } });
    await prisma.authAuditEvent.create({ data: { action: 'PASSWORD_RESET_REQUESTED', emailNormalized, ...requestDetails(req) } });
    if (user?.status === 'ACTIVE') {
      const raw = randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + 30 * 60_000);
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(raw), expiresAt } });
      try {
        await sendPasswordResetEmail(user.email, raw);
      } catch (error) {
        logger.error({ err: error, requestId: res.locals.requestId }, 'Password reset email delivery failed');
        await prisma.passwordResetToken.deleteMany({ where: { tokenHash: hashToken(raw), usedAt: null } });
      }
    }
    return res.json({ success: true, data: { message: 'If the account is eligible, reset instructions will be sent.' } });
  } catch (error) { return next(error); }
});

authRouter.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const input = z.object({ token: z.string().min(20).max(200), password: passwordSchema }).parse(req.body);
    const tokenHash = hashToken(input.token);
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt <= new Date()) throw new AppError('Reset link is invalid or expired', 400, 'RESET_TOKEN_INVALID');
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
      if (consumed.count !== 1) throw new AppError('Reset link is invalid or expired', 400, 'RESET_TOKEN_INVALID');
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash, failedLoginCount: 0, lockedUntil: null } });
      await tx.refreshSession.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'password_reset' } });
      await tx.authAuditEvent.create({ data: { action: 'PASSWORD_RESET_COMPLETED', userId: record.userId, ...requestDetails(req) } });
    });
    return res.json({ success: true, data: { passwordChanged: true } });
  } catch (error) { return next(error); }
});

authRouter.post('/change-password', async (req, res, next) => {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw genericFailure();
    const claims = verifyAccessToken(token);
    const input = z.object({ currentPassword: z.string().min(1).max(1024), newPassword: passwordSchema }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || !await argon2.verify(user.passwordHash, input.currentPassword).catch(() => false)) throw genericFailure();
    const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.refreshSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'password_changed' } }),
      prisma.authAuditEvent.create({ data: { action: 'PASSWORD_CHANGED', userId: user.id, ...requestDetails(req) } }),
    ]);
    clearRefreshCookie(res);
    return res.json({ success: true, data: { passwordChanged: true } });
  } catch (error) { return next(error); }
});
