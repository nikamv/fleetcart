import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const isTest = env.NODE_ENV === 'test';

function makeLimiter({ windowMs, max, code, message }) {
  return rateLimit({
    windowMs,
    max: isTest ? 10000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: { code, message },
      });
    },
  });
}

export const authLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  code: 'RATE_LIMITED',
  message: 'Too many authentication attempts. Please try again later.',
});

export const otpLimiter = makeLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  code: 'OTP_RATE_LIMITED',
  message: 'Too many OTP requests. Please wait before retrying.',
});

export const searchLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 120,
  code: 'SEARCH_RATE_LIMITED',
  message: 'Too many search requests. Please slow down.',
});

export const orderLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 60,
  code: 'ORDER_RATE_LIMITED',
  message: 'Too many order requests. Please try again shortly.',
});
