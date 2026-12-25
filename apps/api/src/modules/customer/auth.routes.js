import { Router } from 'express';
import { z } from 'zod';
import { emailSchema, loginSchema, passwordSchema } from '@fleetcart/validation';
import { validate } from '../../middleware/validate.js';
import { wrap } from '../../utils/asyncHandler.js';
import {
  loginCustomer,
  loginCustomerWithOtp,
  registerCustomer,
  registerCustomerWithOtp,
  sendCustomerOtp,
} from './auth.service.js';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(30).nullish(),
  goal: z.string().trim().max(80).nullish(),
  dailyCalories: z.coerce.number().int().min(500).max(10000).nullish(),
});

const otpSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP');

router.post('/send-otp', validate({
  body: z.object({
    email: emailSchema,
    purpose: z.enum(['login', 'register']).default('login'),
  }),
}), wrap(async (req, res) => {
  res.json({ success: true, data: await sendCustomerOtp(req.body) });
}));

router.post('/login-otp', validate({
  body: z.object({
    email: emailSchema,
    otp: otpSchema,
  }),
}), wrap(async (req, res) => {
  res.json({ success: true, data: await loginCustomerWithOtp(req.body) });
}));

router.post('/register-otp', validate({
  body: registerSchema.extend({ otp: otpSchema }),
}), wrap(async (req, res) => {
  res.status(201).json({ success: true, data: await registerCustomerWithOtp(req.body) });
}));

router.post('/register', validate({ body: registerSchema }), wrap(async (req, res) => {
  res.status(201).json({ success: true, data: await registerCustomer(req.body) });
}));

router.post('/login', validate({ body: loginSchema }), wrap(async (req, res) => {
  res.json({ success: true, data: await loginCustomer(req.body) });
}));

export default router;
