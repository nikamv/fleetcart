import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ROLES } from '@fleetcart/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { ApiError } from '../../utils/ApiError.js';

const DUMMY_HASH = '$2b$10$2nwRCPMwGnMcMDyEI891AewE5x7Cu46kqRceA8VmxVYUyFQaZB74.';

export function signPartnerTokens(partner) {
  const payload = {
    role: ROLES.DELIVERY_PARTNER,
    businessId: partner.businessId,
    kitchenIds: [],
  };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { subject: partner.id, expiresIn: '7d' });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    subject: partner.id,
    expiresIn: '30d',
  });
  return { accessToken, refreshToken };
}

export function toPublicPartner(p) {
  return {
    id: p.id,
    businessId: p.businessId,
    email: p.email,
    fullName: p.fullName,
    phone: p.phone,
    isApproved: p.isApproved,
    isActive: p.isActive,
    isOnline: p.isOnline,
    isBusy: p.isBusy,
    currentLat: p.currentLat,
    currentLng: p.currentLng,
    vehicleType: p.vehicleType,
    vehicleNumber: p.vehicleNumber,
    licenseNumber: p.licenseNumber,
    acceptedTermsAt: p.acceptedTermsAt,
  };
}

export async function registerPartner({ fullName, email, password, phone, vehicleType, vehicleNumber, licenseNumber, acceptedTerms }) {
  if (!acceptedTerms) {
    throw new ApiError(400, 'TERMS_REQUIRED', 'You must accept the Terms & Conditions');
  }
  const normEmail = email.trim().toLowerCase();
  const existing = await prisma.deliveryPartner.findUnique({ where: { email: normEmail } });
  if (existing) {
    throw new ApiError(409, 'EMAIL_EXISTS', 'A delivery partner account with this email already exists');
  }
  const business = await prisma.owBusiness.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } });
  if (!business) {
    throw new ApiError(400, 'NO_BUSINESS', 'No active business configured');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const partner = await prisma.deliveryPartner.create({
    data: {
      businessId: business.id,
      email: normEmail,
      passwordHash,
      fullName,
      phone: phone || null,
      vehicleType: vehicleType || 'Bike',
      vehicleNumber: vehicleNumber || null,
      licenseNumber: licenseNumber || null,
      acceptedTermsAt: new Date(),
      isApproved: false,
      isActive: true,
    },
  });
  return { user: toPublicPartner(partner), tokens: signPartnerTokens(partner) };
}

export async function loginPartner({ email, password }) {
  const normEmail = email.trim().toLowerCase();
  const partner = await prisma.deliveryPartner.findUnique({ where: { email: normEmail } });
  const ok = partner?.passwordHash ? await bcrypt.compare(password, partner.passwordHash) : await bcrypt.compare(password, DUMMY_HASH).then(() => false);
  if (!ok || !partner || !partner.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return { user: toPublicPartner(partner), tokens: signPartnerTokens(partner) };
}
