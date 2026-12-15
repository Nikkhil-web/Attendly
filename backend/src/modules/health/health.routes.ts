import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { ServiceUnavailableError } from '../../lib/errors.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' }, meta: { requestId: res.locals.requestId } });
});

healthRouter.get('/ready', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: 'ready', checks: { database: 'ok' } }, meta: { requestId: res.locals.requestId } });
  } catch (error) {
    next(new ServiceUnavailableError('Database is unavailable; check DATABASE_URL and start the configured PostgreSQL service.', 'DATABASE_UNAVAILABLE'));
  }
});
