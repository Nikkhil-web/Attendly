import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { UserRole } from '@prisma/client';
import { app } from '../../app.js';
import { env, corsOrigins } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';

const email = `auth-${randomUUID()}@example.test`;
const emailNormalized = email.toLowerCase();
const password = 'ValidPassword123';
const frontendOrigin = corsOrigins[0] ?? 'http://localhost:5173';
let userId: string;

function rawCookie(response: request.Response) {
  const cookieHeader = (response.headers['set-cookie'] as string[] | undefined)?.[0];
  return cookieHeader?.split(';', 1)[0];
}

function refreshCookie(response: request.Response) {
  const cookie = rawCookie(response);
  if (!cookie) throw new Error('Expected the response to include the refresh cookie');
  return cookie;
}

async function login() {
  return request(app)
    .post('/api/v1/auth/login')
    .set('User-Agent', 'auth-integration-test')
    .send({ email, password });
}

describe('authentication API security', () => {
  beforeAll(async () => {
    await prisma.$connect();
    await prisma.permission.upsert({ where: { key: 'security.test.permission' }, create: { key: 'security.test.permission', description: 'Auth test permission' }, update: {} });
    await prisma.rolePermission.upsert({ where: { role_permissionKey: { role: UserRole.ADMIN, permissionKey: 'security.test.permission' } }, create: { role: UserRole.ADMIN, permissionKey: 'security.test.permission' }, update: {} });
    const created = await prisma.user.create({ data: {
      email,
      emailNormalized,
      passwordHash: await (await import('argon2')).default.hash(password, { type: (await import('argon2')).default.argon2id }),
      role: UserRole.ADMIN,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    } });
    userId = created.id;
  });

  beforeEach(async () => {
    await prisma.refreshSession.deleteMany({ where: { userId } });
    await prisma.passwordResetToken.deleteMany({ where: { userId } });
    await prisma.loginAttempt.deleteMany({ where: { emailNormalized } });
    await prisma.authAuditEvent.deleteMany({ where: { emailNormalized } });
    await prisma.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: null, status: 'ACTIVE', emailVerifiedAt: new Date() } });
  });

  afterAll(async () => {
    await prisma.authAuditEvent.deleteMany({ where: { emailNormalized } });
    await prisma.loginAttempt.deleteMany({ where: { emailNormalized } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('returns generic credential failures and issues a safe login response with secure cookie attributes', async () => {
    const badExisting = await request(app).post('/api/v1/auth/login').send({ email, password: 'WrongPassword123' });
    const badUnknown = await request(app).post('/api/v1/auth/login').send({ email: 'unknown@example.test', password: 'WrongPassword123' });
    expect(badExisting.status).toBe(401);
    expect(badUnknown.status).toBe(401);
    expect(badExisting.body.error).toEqual(badUnknown.body.error);

    const response = await login();
    expect(response.status).toBe(200);
    expect(response.body.data.user).toEqual({ id: userId, email, role: 'ADMIN', status: 'ACTIVE' });
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(JSON.stringify(response.body)).not.toContain(password);
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');

    const cookie = refreshCookie(response);
    const cookieHeaderValue = response.headers['set-cookie'];
    const cookieHeader = Array.isArray(cookieHeaderValue) ? cookieHeaderValue[0] ?? '' : cookieHeaderValue ?? '';
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toMatch(/SameSite=Lax/i);
    expect(cookieHeader).toContain('Path=/api/v1/auth');
    if (env.AUTH_COOKIE_SECURE === 'true') expect(cookieHeader).toContain('Secure');
    else expect(cookieHeader).not.toMatch(/; Secure/i);
    const stored = await prisma.refreshSession.findUnique({ where: { tokenHash: (await import('node:crypto')).createHash('sha256').update(cookie.split('=')[1] ?? '').digest('hex') } });
    expect(stored).not.toBeNull();
    expect(stored?.tokenHash).not.toBe(cookie.split('=')[1]);

    const audit = await prisma.authAuditEvent.findFirst({ where: { userId, action: 'LOGIN_SUCCESS', userAgent: 'auth-integration-test' } });
    expect(audit?.ipAddress).toBeTruthy();
  });

  it('locks an account after repeated failed attempts and audits the lockout', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(app).post('/api/v1/auth/login').send({ email, password: 'WrongPassword123' });
      expect(response.status).toBe(401);
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.failedLoginCount).toBe(5);
    expect(user.lockedUntil?.getTime()).toBeGreaterThan(Date.now());
    expect(await prisma.authAuditEvent.count({ where: { userId, action: 'ACCOUNT_LOCKED' } })).toBeGreaterThan(0);
    expect((await login()).status).toBe(401);
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const first = await login();
    const oldCookie = refreshCookie(first);
    const rotated = await request(app).post('/api/v1/auth/refresh').set('Origin', frontendOrigin).set('Cookie', oldCookie);
    expect(rotated.status).toBe(200);
    const newCookie = refreshCookie(rotated);
    expect(newCookie).not.toBe(oldCookie);

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Origin', frontendOrigin).set('Cookie', oldCookie);
    expect(reuse.status).toBe(401);
    const family = await prisma.refreshSession.findMany({ where: { userId } });
    expect(family.length).toBe(2);
    expect(family.every((session) => session.revokedAt !== null)).toBe(true);
    expect(family.some((session) => session.revokeReason === 'reuse_detected')).toBe(true);

    const rejectedNew = await request(app).post('/api/v1/auth/refresh').set('Origin', frontendOrigin).set('Cookie', newCookie);
    expect(rejectedNew.status).toBe(401);
  });

  it('revokes the current session at logout and rejects its access token afterward', async () => {
    const loggedIn = await login();
    const accessToken = loggedIn.body.data.accessToken as string;
    const loggedOut = await request(app).post('/api/v1/auth/logout').set('Origin', frontendOrigin).set('Cookie', refreshCookie(loggedIn));
    expect(loggedOut.status).toBe(200);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`)).status).toBe(401);
  });

  it('allows configured CORS origins and blocks untrusted browser origins on cookie auth routes', async () => {
    const allowed = await request(app).options('/api/v1/auth/refresh')
      .set('Origin', frontendOrigin)
      .set('Access-Control-Request-Method', 'POST');
    expect(allowed.headers['access-control-allow-origin']).toBe(frontendOrigin);
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const blocked = await request(app).post('/api/v1/auth/refresh')
      .set('Origin', 'https://attacker.example')
      .set('Cookie', `${env.AUTH_COOKIE_NAME}=invalid`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });
});
