import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const map = {
      P2002: [409, 'DUPLICATE', 'A record with the same unique value already exists'],
      P2003: [409, 'IN_USE', 'This record is referenced by other data. Deactivate it instead of deleting.'],
      P2025: [404, 'NOT_FOUND', 'Record not found'],
    };
    const m = map[err.code];
    if (m) return res.status(m[0]).json({ success: false, error: { code: m[1], message: m[2] } });
  }
  if (err instanceof Prisma.PrismaClientUnknownRequestError && /23001|23503/.test(err.message)) {
    return res.status(409).json({
      success: false,
      error: { code: 'IN_USE', message: 'This record is used by other data. Remove those references or deactivate it instead.' },
    });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    });
  }
  console.error(err);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
  });
}
