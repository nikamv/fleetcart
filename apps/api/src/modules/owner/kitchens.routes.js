import { z } from 'zod';
import bcrypt from 'bcrypt';
import { createKitchenSchema, passwordSchema, emailSchema } from '@fleetcart/validation';
import { createCrudRouter } from '../../utils/crud.js';
import { assertOwned } from '../../utils/ownership.js';

export const kitchensRouter = createCrudRouter({
  model: 'kcKitchen',
  entity: 'kitchen',
  createSchema: createKitchenSchema.extend({ isActive: z.boolean().default(true) }),
  searchFields: ['name', 'code', 'city'],
  orderBy: { createdAt: 'desc' },
  include: { _count: { select: { staffAccess: true } } },
  toData(body) {
    const data = { ...body };
    if (body.gstPercent != null) {
      data.gstEnabled = Number(body.gstPercent) > 0;
      data.gstMode = 'EXCLUDE';
    }
    return data;
  },
});

const staffSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  role: z.enum(['KITCHEN_MANAGER', 'KITCHEN_STAFF']).default('KITCHEN_STAFF'),
  isActive: z.boolean().default(true),
  kitchenIds: z.array(z.string().uuid()).default([]),
});

/** Only the Owner creates kitchen accounts and assigns them to kitchens. */
export const kitchenStaffRouter = createCrudRouter({
  model: 'kcStaff',
  entity: 'kitchen staff',
  createSchema: staffSchema,
  updateSchema: staffSchema.partial().extend({ password: passwordSchema.optional().or(z.literal('').transform(() => undefined)) }),
  searchFields: ['fullName', 'email'],
  include: { kitchens: { include: { kitchen: { select: { id: true, name: true } } } } },
  serialize: ({ passwordHash: _omit, kitchens, ...row }) => ({
    ...row,
    kitchenIds: kitchens.map((k) => k.kitchenId),
    kitchens: kitchens.map((k) => k.kitchen),
  }),
  async toData(body, { mode, businessId }) {
    const { password, kitchenIds, ...rest } = body;
    const data = { ...rest };
    if (password) data.passwordHash = await bcrypt.hash(password, 12);
    if (kitchenIds) {
      await assertOwned('kcKitchen', kitchenIds, businessId, 'kitchen');
      const rows = [...new Set(kitchenIds)].map((kitchenId) => ({ kitchenId }));
      data.kitchens = mode === 'create' ? { create: rows } : { deleteMany: {}, create: rows };
    }
    return data;
  },
});