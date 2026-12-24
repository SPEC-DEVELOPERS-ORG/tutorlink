import { rateLimit } from 'express-rate-limit';
import AuthError from '../../domain/AuthError.js';

export default function createRateLimiter({ windowMs, limit, keyGenerator }) {
  if (!Number.isSafeInteger(windowMs) || windowMs <= 0) {
    throw new TypeError('Rate-limit window must be a positive integer in milliseconds.');
  }
  if (!Number.isSafeInteger(limit) || limit <= 0) {
    throw new TypeError('Rate limit must be a positive integer.');
  }

  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(_request, _response, next) {
      return next(
        new AuthError({
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many attempts. Try again later.',
        }),
      );
    },
  });
}
