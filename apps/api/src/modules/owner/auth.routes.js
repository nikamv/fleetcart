import { Router } from 'express';
import { z } from 'zod';
import { loginSchema } from '@fleetcart/validation';
import { ROLES } from '@fleetcart/shared';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { loginOwner, refreshOwner, getOwnerById } from './auth.service.js';

const router = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

router.post('/login', validate({ body: loginSchema }), wrap(async (req, res) => {
  res.json({ success: true, data: await loginOwner(req.body) });
}));

router.post('/refresh', validate({ body: z.object({ refreshToken: z.string().min(1) }) }), wrap(async (req, res) => {
  res.json({ success: true, data: await refreshOwner(req.body.refreshToken) });
}));

router.get('/me', authenticate, requireRole(ROLES.OWNER), wrap(async (req, res) => {
  res.json({ success: true, data: { user: await getOwnerById(req.auth.userId) } });
}));

export default router;