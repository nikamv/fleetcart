import { Router } from 'express';
import { loginSchema } from '@fleetcart/validation';
import { ROLES } from '@fleetcart/shared';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { wrap } from '../../utils/asyncHandler.js';
import { getKitchenStaffById, loginKitchen } from './auth.service.js';

const router = Router();

router.post('/login', validate({ body: loginSchema }), wrap(async (req, res) => {
  res.json({ success: true, data: await loginKitchen(req.body) });
}));

router.get('/me', authenticate, requireRole(ROLES.KITCHEN_MANAGER, ROLES.KITCHEN_STAFF), wrap(async (req, res) => {
  res.json({ success: true, data: { user: await getKitchenStaffById(req.auth.userId) } });
}));

export default router;
