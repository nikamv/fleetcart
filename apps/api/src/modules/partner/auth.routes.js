import { Router } from 'express';
import { z } from 'zod';
import { emailSchema, loginSchema, passwordSchema } from '@fleetcart/validation';
import { validate } from '../../middleware/validate.js';
import { wrap } from '../../utils/asyncHandler.js';
import { loginPartner, registerPartner } from './auth.service.js';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: emailSchema,
  password: passwordSchema,
  phone: z.string().trim().max(30).nullish(),
  vehicleType: z.string().trim().max(40).optional(),
  vehicleNumber: z.string().trim().max(30).optional(),
});

router.post('/register', validate({ body: registerSchema }), wrap(async (req, res) => {
  res.status(201).json({ success: true, data: await registerPartner(req.body) });
}));

router.post('/login', validate({ body: loginSchema }), wrap(async (req, res) => {
  res.json({ success: true, data: await loginPartner(req.body) });
}));

export default router;
