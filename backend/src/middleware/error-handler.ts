import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from '../lib/logger.js';
import { AppError } from '../lib/errors.js';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route ${req.method} ${req.path} not found`, 404, 'NOT_FOUND'));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const requestId = String(res.locals.requestId ?? 'unknown');
  const appError = error instanceof AppError ? error : undefined;
  const isValidation = error instanceof ZodError;
  const isMalformedJson = error instanceof SyntaxError && 'status' in error && error.status === 400;
  const status = appError?.statusCode ?? (isValidation || isMalformedJson ? 400 : 500);
  const code = appError?.code ?? (isMalformedJson ? 'INVALID_JSON' : isValidation ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR');
  const message = appError?.message ?? (isMalformedJson ? 'Request body must be valid JSON' : isValidation ? 'Request validation failed' : 'An unexpected error occurred');

  if (status >= 500) logger.error({ err: error, requestId, method: req.method, path: req.path }, 'Request failed');
  res.status(status).json({ success: false, error: { code, message }, meta: { requestId } });
};
