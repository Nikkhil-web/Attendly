import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { closeStaleSessions } from './modules/attendance/attendance.routes.js';

const server = app.listen(env.PORT, env.HOST, () => {
  logger.info({ host: env.HOST, port: env.PORT }, 'Attendly API listening');
});
const attendanceCloser = setInterval(() => {
  void closeStaleSessions().catch((error: unknown) => logger.error({ err: error }, 'Could not close expired attendance sessions'));
}, 60_000);

let closing = false;
const shutdown = (signal: string) => {
  if (closing) return;
  closing = true;
  clearInterval(attendanceCloser);
  logger.info({ signal }, 'Shutting down');
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
