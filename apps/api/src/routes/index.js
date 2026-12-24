import { Router } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import ownerAuthRouter from '../modules/owner/auth.routes.js';
import ownerRouter from '../modules/owner/index.js';
import kitchenAuthRouter from '../modules/kitchen/auth.routes.js';
import kitchenRouter from '../modules/kitchen/index.js';
import customerAuthRouter from '../modules/customer/auth.routes.js';
import customerRouter from '../modules/customer/index.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    service: 'gymfuel-api',
    version: 'v1',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

/** Reports real database connectivity. */
router.get('/health/db', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, database: 'connected' });
  } catch {
    res.status(503).json({ success: false, database: 'unavailable' });
  }
});

router.use('/owner/auth', ownerAuthRouter);
router.use('/owner', ownerRouter);
router.use('/kitchen/auth', kitchenAuthRouter);
router.use('/kitchen', kitchenRouter);
router.use('/customer/auth', customerAuthRouter);
router.use('/customer', customerRouter);

export default router;
