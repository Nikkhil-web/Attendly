import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { corsOrigins } from './config/env.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { requestId } from './middleware/request-id.js';
import { logger } from './lib/logger.js';
import { healthRouter } from './modules/health/health.routes.js';
import { openApiDocument } from './openapi.js';
import { authRouter } from './modules/auth/auth.routes.js';

export const app = express();

app.disable('x-powered-by');
app.use(requestId);
app.use(pinoHttp({ logger, customProps: (_req, res) => ({ requestId: res.locals.requestId }) }));
app.use(helmet());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));

const api = express.Router();
api.get('/openapi.json', (_req, res) => res.json(openApiDocument));
api.use('/health', healthRouter);
api.use('/auth', authRouter);
app.use('/api/v1', api);

app.use(notFound);
app.use(errorHandler);
