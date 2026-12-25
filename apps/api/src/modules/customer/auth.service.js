import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ROLES } from '@fleetcart/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendOtpEmail } from '../../utils/mailer.js';

const DUMMY_HASH = '$2b$10$2nwRCPMwGnMcMDyEI891AewE5x7Cu46kqRceA8VmxVYUyFQaZB74.';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_MS = 20 * 1000;
const otpStore = new Map();

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

export function signCustomerTokens(user) {
  const payload = {
    role: ROLES.CUSTOMER,
    businessId: user.businessId,
    kitchenIds: user.kitchenId ? [user.kitchenId] : [],
  };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: '7d' });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    subject: user.id,
    expiresIn: '30d',
  });
  return { accessToken, refreshToken };
}

export function toPublicCustomer(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    goal: user.goal,
    dailyCalories: user.dailyCalories,
    address: user.address,
    locationUrl: user.locationUrl,
    businessId: user.businessId,
  };
}

export async function sendCustomerOtp({ email, purpose }) {
  const normEmail = email.trim().toLowerCase();
  const existing = await prisma.csUser.findUnique({ where: { email: normEmail } });

  if (purpose === 'login') {
    if (!existing || !existing.isActive) {
      throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'No account found with this email. Please create an account.');
    }
  } else if (purpose === 'register') {
    if (existing) {
      throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists. Please sign in.');
    }
  }

  const key = `${purpose}:${normEmail}`;
  const prev = otpStore.get(key);
  if (prev && Date.now() - prev.lastSentAt < OTP_RESEND_MS) {
    const waitSec = Math.ceil((OTP_RESEND_MS - (Date.now() - prev.lastSentAt)) / 1000);
    throw new ApiError(429, 'OTP_COOLDOWN', `Please wait ${waitSec}s before requesting another OTP`);
  }

  const otp = String(crypto.randomInt(100000, 999999));
  otpStore.set(key, {
    codeHash: hashOtp(otp),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    lastSentAt: Date.now(),
  });

  try {
    await sendOtpEmail({ to: normEmail, otp, purpose });
  } catch (err) {
    otpStore.delete(key);
    throw new ApiError(502, 'EMAIL_SEND_FAILED', err?.message ? `Could not send OTP email: ${err.message}` : 'Could not send OTP email');
  }

  return { sent: true, expiresInSeconds: Math.floor(OTP_TTL_MS / 1000) };
}

function assertValidOtp(purpose, email, otp) {
  const normEmail = email.trim().toLowerCase();
  const key = `${purpose}:${normEmail}`;
  const entry = otpStore.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    otpStore.delete(key);
    throw new ApiError(400, 'OTP_EXPIRED', 'OTP has expired. Please request a new code.');
  }
  entry.attempts += 1;
  if (entry.attempts > 5) {
    otpStore.delete(key);
    throw new ApiError(429, 'OTP_TOO_MANY_ATTEMPTS', 'Too many wrong attempts. Please request a new OTP.');
  }
  if (entry.codeHash !== hashOtp(otp.trim())) {
    throw new ApiError(400, 'INVALID_OTP', 'Incorrect OTP code. Please check your email.');
  }
  otpStore.delete(key);
}

export async function registerCustomer({ fullName, email, password, phone, goal, dailyCalories }) {
  const business = await prisma.owBusiness.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } });
  if (!business) throw new ApiError(400, 'NO_BUSINESS', 'No active business configured');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.csUser.create({
    data: {
      businessId: business.id,
      email: email.trim().toLowerCase(),
      passwordHash,
      fullName,
      phone: phone || null,
      goal: goal || null,
      dailyCalories: dailyCalories ?? null,
    },
  });
  return { user: toPublicCustomer(user), ...signCustomerTokens(user) };
}

export async function registerCustomerWithOtp(payload) {
  assertValidOtp('register', payload.email, payload.otp);
  return registerCustomer(payload);
}

export async function loginCustomer({ email, password }) {
  const user = await prisma.csUser.findUnique({ where: { email: email.trim().toLowerCase() } });
  const valid = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !user.passwordHash || !valid || !user.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return { user: toPublicCustomer(user), ...signCustomerTokens(user) };
}

export async function loginCustomerWithOtp({ email, otp }) {
  assertValidOtp('login', email, otp);
  const user = await prisma.csUser.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Account not found or inactive');
  }
  return { user: toPublicCustomer(user), ...signCustomerTokens(user) };
}
