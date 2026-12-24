// Nutrition is always derived from ingredient nutrition (per 100 g) x recipe quantities.
// Ingredients without nutrition data are reported in `missingNutrition`, never guessed.

const MAP = {
  calories: 'caloriesKcal',
  protein: 'proteinG',
  carbs: 'carbsG',
  fat: 'fatG',
  fiber: 'fiberG',
  sugar: 'sugarG',
  sodium: 'sodiumMg',
};
const KEYS = Object.keys(MAP);
const zero = () => Object.fromEntries(KEYS.map((k) => [k, 0]));
const round = (o, m = 1) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10 ** m) / 10 ** m]));
const scale = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * f]));
const add = (a, b) => Object.fromEntries(KEYS.map((k) => [k, a[k] + b[k]]));

/** @param {{servings:number, ingredients:{quantityG:any, ingredient:{name:string, nutrition:any}}[]}} recipe */
export function recipeNutrition(recipe) {
  let total = zero();
  const missing = [];
  for (const ri of recipe.ingredients) {
    const n = ri.ingredient.nutrition;
    if (!n) {
      missing.push(ri.ingredient.name);
      continue;
    }
    const factor = Number(ri.quantityG) / 100;
    total = add(total, Object.fromEntries(KEYS.map((k) => [k, Number(n[MAP[k]]) * factor])));
  }
  const servings = recipe.servings || 1;
  return { total, perServing: scale(total, 1 / servings), missing };
}

/** Compute meal nutrition (per portion multiplier 1) plus per-variant values and allergens. */
export function mealNutrition(meal) {
  let base = zero();
  const missing = new Set();
  const allergens = new Set();
  for (const mr of meal.recipes) {
    const n = recipeNutrition(mr.recipe);
    base = add(base, scale(n.perServing, Number(mr.servings)));
    n.missing.forEach((m) => missing.add(m));
    for (const ri of mr.recipe.ingredients) ri.ingredient.allergens?.forEach((a) => allergens.add(a.allergen.name));
  }
  return {
    base: round(base),
    variants: meal.variants.map((v) => ({ variantId: v.id, ...round(scale(base, Number(v.portionMultiplier))) })),
    missingNutrition: [...missing],
    allergens: [...allergens],
  };
}

export const roundNutrition = (o) => round(o);