import { z } from 'zod';
import { createCrudRouter } from '../../utils/crud.js';
import { ApiError } from '../../utils/ApiError.js';

export const subscriptionPlansRouter = createCrudRouter({
  model: 'coSubscriptionPlan',
  entity: 'subscription plan',
  createSchema: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    description: z.string().trim().max(500).nullish(),
    billingCycle: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']),
    durationDays: z.coerce.number().int().min(1, 'At least 1 day'),
    mealsPerDay: z.coerce.number().int().min(1).max(10),
    price: z.coerce.number().min(0, 'Price must be 0 or more'),
    isActive: z.boolean().default(true),
  }),
  orderBy: { name: 'asc' },
});

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:MM');

export const deliverySlotsRouter = createCrudRouter({
  model: 'coDeliverySlot',
  entity: 'delivery slot',
  createSchema: z.object({
    name: z.string().trim().min(2).max(80),
    startTime: time,
    endTime: time,
    isActive: z.boolean().default(true),
  }),
  orderBy: { startTime: 'asc' },
  toData(body, { existing }) {
    const start = body.startTime ?? existing?.startTime;
    const end = body.endTime ?? existing?.endTime;
    if (start && end && end <= start) throw new ApiError(400, 'INVALID_TIME_RANGE', 'End time must be after start time');
    return body;
  },
});

export const dietTemplatesRouter = createCrudRouter({
  model: 'coDietTemplate',
  entity: 'diet template',
  createSchema: z.object({
    name: z.string().trim().min(2).max(120),
    goal: z.string().trim().max(80).nullish(),
    description: z.string().trim().max(500).nullish(),
    isActive: z.boolean().default(true),
    target: z.object({
      caloriesKcal: z.coerce.number().int().min(500, 'Min 500 kcal').max(10000),
      proteinG: z.coerce.number().int().min(0),
      carbsG: z.coerce.number().int().min(0),
      fatG: z.coerce.number().int().min(0),
    }).optional(),
  }),
  orderBy: { name: 'asc' },
  include: { target: true },
  toData({ target, ...rest }, { mode }) {
    const data = { ...rest };
    if (target) data.target = mode === 'create' ? { create: target } : { upsert: { create: target, update: target } };
    return data;
  },
});