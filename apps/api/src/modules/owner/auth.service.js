import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { ROLES } from '@fleetcart/shared';

// Valid bcrypt hash of a random string; used to keep timing similar when the email is unknown.
const DUMMY_HASH = '$2b$10$2nwRCPMwGnMcMDyEI891AewE5x7Cu46kqRceA8VmxVYUyFQaZB74.';

export function signTokens(user) {
  const payload = { role: ROLES.OWNER, businessId: user.businessId };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: '15m' });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    subject: user.id,
    expiresIn: '7d',
  });
  return { accessToken, refreshToken };
}

export function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    businessId: user.businessId,
    fullName: user.profile?.fullName ?? null,
  };
}

export async function loginOwner({ email, password }) {
  const user = await prisma.owUser.findUnique({ where: { email }, include: { profile: true } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  await prisma.owUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return { user: toPublicUser(user), ...signTokens(user) };
}

export async function refreshOwner(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired refresh token');
  }
  if (payload.type !== 'refresh') throw new ApiError(401, 'INVALID_TOKEN', 'Invalid refresh token');
  const user = await prisma.owUser.findUnique({ where: { id: payload.sub }, include: { profile: true } });
  if (!user || !user.isActive) throw new ApiError(401, 'INVALID_TOKEN', 'Account is not active');
  return { user: toPublicUser(user), ...signTokens(user) };
}

export async function getOwnerById(id) {
  const user = await prisma.owUser.findUnique({ where: { id }, include: { profile: true } });
  if (!user || !user.isActive) throw new ApiError(401, 'UNAUTHENTICATED', 'Account not found or inactive');
  return toPublicUser(user);
}