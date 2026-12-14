import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

export interface AccessTokenClaims {
  sub: string;
  role: string;
  sid: string;
  iat: number;
  exp: number;
}

const invalidToken = () => new AppError('Authentication required', 401, 'UNAUTHENTICATED');

export function createAccessToken(payload: Pick<AccessTokenClaims, 'sub' | 'role' | 'sid'>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + env.ACCESS_TOKEN_TTL_SECONDS })).toString('base64url');
  const input = `${header}.${body}`;
  const signature = createHmac('sha256', env.ACCESS_TOKEN_SECRET).update(input).digest('base64url');
  return `${input}.${signature}`;
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const parts = token.split('.');
  if (parts.length !== 3) throw invalidToken();
  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) throw invalidToken();

  let header: unknown;
  let payload: unknown;
  let received: Buffer;
  try {
    header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString());
    payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());
    received = Buffer.from(encodedSignature, 'base64url');
  } catch {
    throw invalidToken();
  }

  const expected = createHmac('sha256', env.ACCESS_TOKEN_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest();
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw invalidToken();
  if (!header || typeof header !== 'object' || !('alg' in header) || header.alg !== 'HS256') throw invalidToken();
  if (!payload || typeof payload !== 'object') throw invalidToken();

  const claims = payload as Partial<AccessTokenClaims>;
  if (
    typeof claims.sub !== 'string' || !claims.sub ||
    typeof claims.role !== 'string' || !claims.role ||
    typeof claims.sid !== 'string' || !claims.sid ||
    typeof claims.iat !== 'number' ||
    typeof claims.exp !== 'number' || claims.exp <= Math.floor(Date.now() / 1000)
  ) throw invalidToken();

  return claims as AccessTokenClaims;
}
