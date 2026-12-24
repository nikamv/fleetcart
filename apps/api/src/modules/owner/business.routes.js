import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma.js';
import { wrap } from '../../utils/asyncHandler.js';
import { audit } from '../../utils/audit.js';
import { validate } from '../../middleware/validate.js';

const router = Router();

const schema = z.object({
  name: z.string().trim().min(2, 'Business name must be at least 2 characters').max(120),
  legalName: z.string().trim().max(160).nullish(),
  timezone: z.string().trim().refine((tz) => {
    try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
  }, 'Unknown timezone (e.g. Asia/Kolkata)'),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code'),
});

const read = async (businessId) => {
  const b = await prisma.owBusiness.findUniqueOrThrow({ where: { id: businessId }, include: { settings: true } });
  return { id: b.id, name: b.name, legalName: b.legalName, timezone: b.settings?.timezone, currency: b.settings?.currency };
};

router.get('/', wrap(async (req, res) => res.json({ success: true, data: await read(req.auth.businessId) })));

router.put('/', validate({ body: schema }), wrap(async (req, res) => {
  const { businessId } = req.auth;
  const { name, legalName, timezone, currency } = req.body;
  await prisma.$transaction([
    prisma.owBusiness.update({ where: { id: businessId }, data: { name, legalName } }),
    prisma.owBusinessSettings.upsert({
      where: { businessId },
      create: { businessId, timezone, currency },
      update: { timezone, currency },
    }),
  ]);
  await audit(req, 'UPDATE', 'business settings', businessId, { name });
  res.json({ success: true, data: await read(businessId) });
}));

export default router;