import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { ApiError } from '../../utils/ApiError.js';

const DUMMY_HASH = '$2b$10$2nwRCPMwGnMcMDyEI891AewE5x7Cu46kqRceA8VmxVYUyFQaZB74.';

export function signKitchenTokens(staff, kitchenIds) {
  const payload = {
    role: staff.role,
    businessId: staff.businessId,
    kitchenIds,
  };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { subject: staff.id, expiresIn: '12h' });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    subject: staff.id,
    expiresIn: '7d',
  });
  return { accessToken, refreshToken };
}

export function toPublicStaff(staff) {
  return {
    id: staff.id,
    email: staff.email,
    fullName: staff.fullName,
    role: staff.role,
    businessId: staff.businessId,
    kitchens: staff.kitchens.map((k) => k.kitchen),
  };
}

export async function loginKitchen({ email, password }) {
  const staff = await prisma.kcStaff.findUnique({
    where: { email },
    include: { kitchens: { include: { kitchen: { select: { id: true, name: true, code: true, isActive: true } } } } },
  });
  const valid = await bcrypt.compare(password, staff?.passwordHash ?? DUMMY_HASH);
  if (!staff || !valid || !staff.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  const activeKitchens = staff.kitchens.filter((k) => k.kitchen.isActive);
  if (!activeKitchens.length) {
    throw new ApiError(403, 'NO_KITCHEN_ASSIGNED', 'No active kitchen is assigned to this account. Contact the Owner.');
  }
  const kitchenIds = activeKitchens.map((k) => k.kitchenId);
  return {
    user: toPublicStaff({ ...staff, kitchens: activeKitchens }),
    ...signKitchenTokens(staff, kitchenIds),
  };
}

export async function getKitchenStaffById(id) {
  const staff = await prisma.kcStaff.findUnique({
    where: { id },
    include: { kitchens: { include: { kitchen: { select: { id: true, name: true, code: true, isActive: true } } } } },
  });
  if (!staff || !staff.isActive) throw new ApiError(401, 'UNAUTHENTICATED', 'Account not found or inactive');
  return toPublicStaff(staff);
}
