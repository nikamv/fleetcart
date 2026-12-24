import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Authentication foundation. Verifies a Bearer access token and sets req.auth.
 * Token payload (issued by future login flows): { sub, role, businessId, kitchenIds? }.
 * Scope (businessId / kitchenIds) always comes from the token, never from client input.
 */
export function authenticate(req, _res, next) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'UNAUTHENTICATED', 'Missing or malformed Authorization header'));
  }
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    req.auth = {
      userId: payload.sub,
      role: payload.role,
      businessId: payload.businessId,
      kitchenIds: payload.kitchenIds ?? [],
    };
    return next();
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired access token'));
  }
}

/**
 * Role-based authorization. Use after authenticate().
 * @param {...string} roles
 */
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
