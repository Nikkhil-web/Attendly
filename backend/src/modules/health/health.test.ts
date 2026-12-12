import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';

afterAll(async () => prisma.$disconnect());

describe('health endpoint', () => {
  it('returns the API envelope and propagates a request id', async () => {
    const response = await request(app).get('/api/v1/health').set('x-request-id', 'health-test-1');
    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe('health-test-1');
    expect(response.body).toMatchObject({ success: true, data: { status: 'ok' }, meta: { requestId: 'health-test-1' } });
  });

  it('returns a consistent not found envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/missing');
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' }, meta: { requestId: expect.any(String) } });
  });
});
