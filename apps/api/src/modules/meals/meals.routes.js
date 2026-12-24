import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma.js';
import { createCrudRouter } from '../../utils/crud.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';
import { audit } from '../../utils/audit.js';
import { assertOwned } from '../../utils/ownership.js';
import { mealNutrition } from '../../utils/nutrition.js';
import { validate } from '../../middleware/validate.js';

const money = z.coerce.number().min(0, 'Must be 0 or more');

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  description: z.string().trim().max(500).nullish(),
  categoryId: z.string().uuid().nullish(),
  dietType: z.enum(['VEG', 'NON_VEG', 'EGG', 'VEGAN']).default('VEG'),
  isActive: z.boolean().default(true),
  recipes: z.array(z.object({
    recipeId: z.string().uuid('Select a recipe'),
    servings: z.coerce.number().positive().default(1),
  })).default([]),
  variants: z.array(z.object({
    name: z.string().trim().min(1, 'Variant name is required').max(60),
    portionMultiplier: z.coerce.number().positive('Must be greater than 0').default(1),
    price: money,
    isActive: z.boolean().default(true),
  })).min(1, 'Add at least one variant (portion size and price)'),
  customizationGroups: z.array(z.object({
    name: z.string().trim().min(1, 'Group name is required').max(60),
    isRequired: z.boolean().default(false),
    maxSelect: z.coerce.number().int().min(1).default(1),
    options: z.array(z.object({
      name: z.string().trim().min(1, 'Option name is required').max(60),
      priceDelta: z.coerce.number().default(0),
    })).default([]),
  })).default([]),
});

const include = {
  category: true,
  recipes: {
    include: {
      recipe: {
        include: {
          ingredients: { include: { ingredient: { include: { nutrition: true, allergens: { include: { allergen: true } } } } } },
        },
      },
    },
  },
  variants: true,
  customizationGroups: { include: { options: true } },
};

export const mealsRouter = createCrudRouter({
  model: 'coMeal',
  entity: 'meal',
  createSchema,
  orderBy: { name: 'asc' },
  include,
  serialize: (row) => {
    const n = mealNutrition(row);
    return {
      ...row,
      recipes: row.recipes.map((mr) => ({ recipeId: mr.recipeId, recipeName: mr.recipe.name, servings: mr.servings })),
      variants: row.variants.map((v) => ({ ...v, nutrition: n.variants.find((x) => x.variantId === v.id) })),
      nutrition: { base: n.base, missingNutrition: n.missingNutrition },
      allergens: n.allergens,
    };
  },
  async toData(body, { mode, businessId }) {
    const { recipes, variants, customizationGroups, ...rest } = body;
    const data = { ...rest };
    if (rest.categoryId) await assertOwned('coMealCategory', [rest.categoryId], businessId, 'category');
    const wrapNested = (rows) => (mode === 'create' ? { create: rows } : { deleteMany: {}, create: rows });
    if (recipes) {
      const ids = recipes.map((r) => r.recipeId);
      if (new Set(ids).size !== ids.length) throw new ApiError(400, 'DUPLICATE_RECIPE', 'A recipe is listed more than once');
      await assertOwned('coRecipe', ids, businessId, 'recipe');
      data.recipes = wrapNested(recipes);
    }
    if (variants) data.variants = wrapNested(variants);
    if (customizationGroups) {
      data.customizationGroups = wrapNested(
        customizationGroups.map(({ options, ...g }) => ({ ...g, options: { create: options } })),
      );
    }
    return data;
  },
});

export const mealCategoriesRouter = createCrudRouter({
  model: 'coMealCategory',
  entity: 'meal category',
  createSchema: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    sortOrder: z.coerce.number().int().default(0),
    isActive: z.boolean().default(true),
  }),
  orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
});

/** Kitchen-specific meal availability (Owner-controlled). */
export const availabilityRouter = Router();
const idParams = z.object({ id: z.string().uuid() });

async function requireKitchen(id, businessId) {
  const k = await prisma.kcKitchen.findFirst({ where: { id, businessId } });
  if (!k) throw new ApiError(404, 'NOT_FOUND', 'Kitchen not found');
  return k;
}

availabilityRouter.get('/:id/availability', validate({ params: idParams }), wrap(async (req, res) => {
  const { businessId } = req.auth;
  await requireKitchen(req.params.id, businessId);
  const [meals, rows] = await Promise.all([
    prisma.coMeal.findMany({ where: { businessId }, select: { id: true, name: true, isActive: true }, orderBy: { name: 'asc' } }),
    prisma.kcMealAvailability.findMany({ where: { kitchenId: req.params.id, isAvailable: true } }),
  ]);
  const on = new Set(rows.map((r) => r.mealId));
  res.json({ success: true, data: meals.map((m) => ({ ...m, isAvailable: on.has(m.id) })) });
}));

availabilityRouter.put(
  '/:id/availability',
  validate({ params: idParams, body: z.object({ mealIds: z.array(z.string().uuid()) }) }),
  wrap(async (req, res) => {
    const { businessId } = req.auth;
    const kitchen = await requireKitchen(req.params.id, businessId);
    const mealIds = [...new Set(req.body.mealIds)];
    await assertOwned('coMeal', mealIds, businessId, 'meal');
    await prisma.$transaction([
      prisma.kcMealAvailability.deleteMany({ where: { kitchenId: kitchen.id } }),
      prisma.kcMealAvailability.createMany({ data: mealIds.map((mealId) => ({ kitchenId: kitchen.id, mealId })) }),
    ]);
    await audit(req, 'UPDATE', 'kitchen availability', kitchen.id, { name: kitchen.name, meals: mealIds.length });
    res.json({ success: true, data: { kitchenId: kitchen.id, available: mealIds.length } });
  }),
);