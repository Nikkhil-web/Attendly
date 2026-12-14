import express from 'express';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAccessToken } from '../modules/auth/access-token.js';
import { errorHandler } from './error-handler.js';
import {
  authorize,
  createAuthenticate,
  requireParentChildScope,
  requirePermission,
  requireTeacherClassScope,
  type AuthContext,
} from './auth.js';

const contexts: Record<string, AuthContext> = {
  teacher: { id: 'teacher-1', email: 'teacher@example.edu', role: 'TEACHER', status: 'ACTIVE', permissions: ['attendance.sessions.manage'], sessionId: 'session-teacher' },
  student: { id: 'student-1', email: 'student@example.edu', role: 'STUDENT', status: 'ACTIVE', permissions: ['attendance.read.own'], sessionId: 'session-student' },
  parent: { id: 'parent-1', email: 'parent@example.edu', role: 'PARENT', status: 'ACTIVE', permissions: ['attendance.read.linked_children'], sessionId: 'session-parent' },
};

const authenticate = createAuthenticate(async (userId, sessionId) => {
  const context = contexts[userId.replace(/-1$/, '')];
  return context?.sessionId === sessionId ? context : null;
});

const app = express();
app.get('/teacher/:classId', authenticate, authorize('TEACHER'), requirePermission('attendance.sessions.manage'), requireTeacherClassScope(async (userId, classId) => userId === 'teacher-1' && classId === 'class-owned'), (_req, res) => res.json({ success: true }));
app.get('/parent/:childId', authenticate, authorize('PARENT'), requirePermission('attendance.read.linked_children'), requireParentChildScope(async (userId, childId) => userId === 'parent-1' && childId === 'child-linked'), (_req, res) => res.json({ success: true }));
app.use(errorHandler);

function bearer(userId: keyof typeof contexts) {
  const context = contexts[userId];
  if (!context) throw new Error(`Missing auth fixture for ${userId}`);
  return `Bearer ${createAccessToken({ sub: context.id, role: context.role, sid: context.sessionId })}`;
}

describe('authentication and authorization middleware', () => {
  it('rejects requests without a valid authenticated context', async () => {
    const response = await request(app).get('/teacher/class-owned');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('denies a student attempting a teacher-only route', async () => {
    const response = await request(app).get('/teacher/class-owned').set('Authorization', bearer('student'));
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows a teacher only for an assigned class', async () => {
    const allowed = await request(app).get('/teacher/class-owned').set('Authorization', bearer('teacher'));
    const denied = await request(app).get('/teacher/another-class').set('Authorization', bearer('teacher'));
    expect(allowed.status).toBe(200);
    expect(denied.status).toBe(403);
  });

  it('denies a parent access to a child outside their linked family', async () => {
    const allowed = await request(app).get('/parent/child-linked').set('Authorization', bearer('parent'));
    const denied = await request(app).get('/parent/other-child').set('Authorization', bearer('parent'));
    expect(allowed.status).toBe(200);
    expect(denied.status).toBe(403);
  });
});
