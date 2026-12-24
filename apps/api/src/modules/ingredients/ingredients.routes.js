import { z } from 'zod';
import { createCrudRouter } from '../../utils/crud.js';
import { assertOwned } from '../../utils/ownership.js';

const num = z.coerce.number().min(0, 'Must be 0 or more').default(0);

const nutritionSchema = z.object({
  caloriesKcal: num, proteinG: num, carbsG: num, fatG: num, fiberG: num, sugarG: num, sodiumMg: num,
});

const dietType = z.enum(['VEG', 'NON_VEG', 'EGG', 'VEGAN']);

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  category: z.string().trim().max(80).nullish(),
  dietType: dietType.default('VEG'),
  isActive: z.boolean().default(true),
  nutrition: nutritionSchema.optional(),
  allergenIds: z.array(z.string().uuid()).default([]),
});

export const ingredientsRouter = createCrudRouter({
  model: 'coIngredient',
  entity: 'ingredient',
  createSchema,
  searchFields: ['name', 'category'],
  orderBy: { name: 'asc' },
  include: { nutrition: true, allergens: { include: { allergen: true } } },
  serialize: ({ allergens, ...row }) => ({
    ...row,
    allergens: allergens.map((a) => ({ id: a.allergen.id, name: a.allergen.name })),
  }),
  async toData(body, { mode, businessId }) {
    const { nutrition, allergenIds, ...rest } = body;
    const data = { ...rest };
    if (nutrition) {
      data.nutrition = mode === 'create' ? { create: nutrition } : { upsert: { create: nutrition, update: nutrition } };
    }
    if (allergenIds) {
      await assertOwned('coAllergen', allergenIds, businessId, 'allergen');
      const rows = [...new Set(allergenIds)].map((allergenId) => ({ allergenId }));
      data.allergens = mode === 'create' ? { create: rows } : { deleteMany: {}, create: rows };
    }
    return data;
  },
});

export const allergensRouter = createCrudRouter({
  model: 'coAllergen',
  entity: 'allergen',
  createSchema: z.object({ name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80) }),
  orderBy: { name: 'asc' },
});