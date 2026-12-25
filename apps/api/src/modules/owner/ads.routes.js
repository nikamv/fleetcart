import { z } from 'zod';
import { createCrudRouter } from '../../utils/crud.js';

const adSchema = z.object({
  title: z.string().trim().min(2, 'Ad title is required').max(120),
  imageUrl: z.string().trim().min(5, 'Upload an ad image').max(1000),
  placement: z.enum(['HOME_TOP', 'MENU_TOP']).default('HOME_TOP'),
  linkUrl: z.string().trim().max(500).nullish(),
  durationSeconds: z.coerce.number().int().min(2).max(60).default(5),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const adsRouter = createCrudRouter({
  model: 'owAppAd',
  entity: 'app ad',
  createSchema: adSchema,
  updateSchema: adSchema.partial(),
  searchFields: ['title', 'placement'],
  orderBy: { createdAt: 'desc' },
});
