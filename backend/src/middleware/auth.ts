import type { Request, RequestHandler } from 'express';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { corsOrigins } from '../config/env.js';
import { verifyAccessToken } from '../modules/auth/access-token.js';
import type { AccountStatus, UserRole } from '@prisma/client';

export interface AuthContext {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  permissions: string[];
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const unauthorized = () => new AppError('Authentication required', 401, 'UNAUTHENTICATED');
const forbidden = () => new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN');

export type AuthContextLoader = (userId: string, sessionId: string) => Promise<AuthContext | null>;

async function loadActiveContext(userId: string, sessionId: string): Promise<AuthContext | null> {
  const session = await prisma.refreshSession.findFirst({
    where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() }, user: { status: 'ACTIVE', emailVerifiedAt: { not: null } } },
    select: {
      id: true,
      user: { select: { id: true, email: true, role: true, status: true } },
    },
  });
  if (!session) return null;
  const permissions = await prisma.rolePermission.findMany({ where: { role: session.user.role }, select: { permissionKey: true } });
  return {
    ...session.user,
    sessionId: session.id,
    permissions: permissions.map(({ permissionKey }) => permissionKey),
  };
}

export function createAuthenticate(loadContext: AuthContextLoader = loadActiveContext): RequestHandler {
  return async (req, _res, next) => {
    try {
      const authorization = req.get('authorization');
      const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
      if (!match?.[1]) throw unauthorized();
      const claims = verifyAccessToken(match[1]);
      const context = await loadContext(claims.sub, claims.sid);
      if (!context || context.status !== 'ACTIVE') throw unauthorized();
      req.auth = context;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticate();

/** SameSite is the primary cookie CSRF defense; reject browser requests from any supplied untrusted Origin too. */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !corsOrigins.includes(origin)) {
    return next(new AppError('Request origin is not allowed', 403, 'ORIGIN_NOT_ALLOWED'));
  }
  return next();
};

export function authorize(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(unauthorized());
    if (!roles.includes(req.auth.role)) return next(forbidden());
    return next();
  };
}

export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(unauthorized());
    if (!req.auth.permissions.includes(permission)) return next(forbidden());
    return next();
  };
}

export type OwnershipCheck = (userId: string, resourceId: string) => Promise<boolean>;

function scopeMiddleware(
  allowedRole: UserRole,
  getResourceId: (request: Request) => string | undefined,
  checkOwnership: OwnershipCheck,
): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.auth) throw unauthorized();
      if (req.auth.role === 'ADMIN') return next();
      if (req.auth.role !== allowedRole) throw forbidden();
      const resourceId = getResourceId(req);
      if (!resourceId || !await checkOwnership(req.auth.id, resourceId)) throw forbidden();
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/** Inject a Phase 3 assignment lookup; this helper never treats a teacher role alone as class access. */
export function requireTeacherClassScope(checkAssignment: OwnershipCheck, paramName = 'classId'): RequestHandler {
  return scopeMiddleware('TEACHER', (req) => {
    const value = req.params[paramName];
    return typeof value === 'string' ? value : undefined;
  }, checkAssignment);
}

/** Inject a Phase 3 parent-child link lookup; parents may access only explicitly linked children. */
export function requireParentChildScope(checkLink: OwnershipCheck, paramName = 'childId'): RequestHandler {
  return scopeMiddleware('PARENT', (req) => {
    const value = req.params[paramName];
    return typeof value === 'string' ? value : undefined;
  }, checkLink);
}
