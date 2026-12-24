import { Router } from 'express';
import { ApiError } from '../utils/ApiError.js';

/**
 * Placeholder auth namespace. Login flows are not implemented yet; returns 501.
 * @param {string} audience 'owner' | 'kitchen' | 'customer'
 */
export function createAuthPlaceholderRouter(audience) {
  const router = Router();
  router.post('/login', (_req, _res, next) =>
    next(new ApiError(501, 'NOT_IMPLEMENTED', `${audience} login is not implemented yet`)),
  );
  return router;
}
