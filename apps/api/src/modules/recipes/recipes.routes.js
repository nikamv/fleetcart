import { z } from 'zod';
import { createCrudRouter } from '../../utils/crud.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertOwned } from '../../utils/ownership.js';
import { recipeNutrition, roundNutrition } from '../../utils/nutrition.js';

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  description: z.string().trim().max(500).nullish(),
  instructions: z.string().trim().max(10000).nullish(),
  servings: z.coerce.number().int().min(1, 'At least 1 serving').default(1),
  isActive: z.boolean().default(true),
  ingredients: z
    .array(z.object({
      ingredientId: z.string().uuid('Select an ingredient'),
      quantityG: z.coerce.number().positive('Quantity must be greater than 0'),
    }))
    .min(1, 'Add at least one ingredient'),
});

export const recipesRouter = createCrudRouter({
  model: 'coRecipe',
  entity: 'recipe',
  createSchema,
  orderBy: { name: 'asc' },
  include: { ingredients: { include: { ingredient: { include: { nutrition: true } } } } },
  serialize: (row) => {
    const n = recipeNutrition(row);
    return {
      ...row,
      ingredients: row.ingredients.map((ri) => ({
        ingredientId: ri.ingredientId,
        ingredientName: ri.ingredient.name,
        quantityG: ri.quantityG,
      })),
      nutrition: {
        total: roundNutrition(n.total),
        perServing: roundNutrition(n.perServing),
        missingNutrition: n.missing,
      },
    };
  },
  async toData(body, { mode, businessId }) {
    const { ingredients, ...rest } = body;
    const data = { ...rest };
    if (ingredients) {
      const ids = ingredients.map((i) => i.ingredientId);
      if (new Set(ids).size !== ids.length) throw new ApiError(400, 'DUPLICATE_INGREDIENT', 'An ingredient is listed more than once');
      await assertOwned('coIngredient', ids, businessId, 'ingredient');
      data.ingredients = mode === 'create' ? { create: ingredients } : { deleteMany: {}, create: ingredients };
    }
    return data;
  },
});