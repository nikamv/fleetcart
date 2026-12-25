import Badge, { ActiveBadge } from '../components/Badge.jsx';
import { DIET_LABELS, money, num } from './format.js';

const DIET_OPTIONS = Object.entries(DIET_LABELS).map(([value, label]) => ({ value, label }));
const dietBadge = (d) => <Badge tone={d === 'NON_VEG' ? 'red' : d === 'EGG' ? 'amber' : 'green'}>{DIET_LABELS[d]}</Badge>;
const active = { name: 'isActive', label: 'Active', type: 'checkbox', default: true };
const statusCol = { key: 'isActive', header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> };
const nameCol = { key: 'name', header: 'Name', render: (r) => <span className="font-medium">{r.name}</span> };
const missingBadge = (m) => (m?.length ? <Badge tone="amber">Missing nutrition: {m.length}</Badge> : null);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Resource configs for ResourcePage. `fields` drive the form (types: text, email, number, textarea,
 * select, multiselect, checkbox, password, group, rows). Field names match the API payload keys.
 */
export const RESOURCES = {
  branches: {
    title: 'Branches', itemLabel: 'branch', path: 'branches', wide: true,
    description: 'Create and manage your branch locations, commission %, delivery radius, and B2B/B2C modes.',
    columns: [
      nameCol,
      { key: 'code', header: 'Code' },
      { key: 'city', header: 'City', render: (r) => r.city ?? '-' },
      { key: 'commissionPct', header: 'Owner %', render: (r) => `${Number(r.commissionPct ?? 15)}%` },
      { key: 'gstPercent', header: 'GST %', render: (r) => (Number(r.gstPercent ?? 0) > 0 ? `${Number(r.gstPercent)}%` : '0%') },
      { key: 'modes', header: 'Modes', render: (r) => [r.supportsB2C && 'B2C', r.supportsB2B && 'B2B'].filter(Boolean).join(' / ') || '-' },
      { key: 'staff', header: 'Staff', render: (r) => r._count?.staffAccess ?? 0 },
      statusCol,
    ],
    fields: [
      { name: 'name', label: 'Branch name', type: 'text', required: true },
      { name: 'code', label: 'Branch code', type: 'text', required: true, help: '2-20 letters, digits or hyphens (e.g. PUNE-1)' },
      { name: 'commissionPct', label: 'Owner commission (%)', type: 'number', min: 0, max: 100, step: 0.5, default: 15 },
      { name: 'gstPercent', label: 'GST (%) — set 0 for no GST', type: 'number', min: 0, max: 28, step: 0.5, default: 0 },
      { name: 'deliveryRadiusKm', label: 'Delivery radius (km)', type: 'number', min: 0.5, max: 100, step: 0.5, default: 10 },
      { name: '_mapPicker', label: 'Select Branch Location on Map', type: 'mapPicker' },
      { name: 'latitude', label: 'Latitude', type: 'number', step: 'any', required: true },
      { name: 'longitude', label: 'Longitude', type: 'number', step: 'any', required: true },
      { name: 'addressLine', label: 'Address', type: 'text' },
      { name: 'city', label: 'City', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'imageUrl', label: 'Branch image', type: 'imageUpload' },
      { name: 'supportsB2C', label: 'Supports B2C retail orders', type: 'checkbox', default: true },
      { name: 'supportsB2B', label: 'Supports B2B bulk orders', type: 'checkbox', default: true },
      active,
    ],
  },

  'branch-staff': {
    title: 'Branch Logins', itemLabel: 'branch login', path: 'branch-staff',
    description: 'Create login accounts for your branches. Each account can access only its assigned branch.',
    columns: [
      { key: 'fullName', header: 'Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
      { key: 'email', header: 'Email' },
      { key: 'role', header: 'Role', render: (r) => (r.role === 'KITCHEN_MANAGER' ? 'Branch Manager' : 'Branch Staff') },
      { key: 'kitchens', header: 'Branches', render: (r) => (r.kitchens.length ? r.kitchens.map((k) => k.name).join(', ') : <span className="text-slate-500">Unassigned</span>) },
      statusCol,
    ],
    fields: [
      { name: 'fullName', label: 'Full name', type: 'text', required: true },
      { name: 'email', label: 'Login email', type: 'email', required: true },
      { name: 'password', label: 'Password', type: 'password', help: 'Min 8 characters. On edit, leave blank to keep the current password.' },
      { name: 'role', label: 'Role', type: 'select', required: true, default: 'KITCHEN_MANAGER', options: [{ value: 'KITCHEN_MANAGER', label: 'Branch manager' }, { value: 'KITCHEN_STAFF', label: 'Branch staff' }] },
      { name: 'kitchenIds', label: 'Assigned branches', type: 'multiselect', optionsFrom: { path: 'branches' }, emptyText: 'Create a branch first.' },
      active,
    ],
  },

  allergens: {
    title: 'Allergens', itemLabel: 'allergen', path: 'allergens',
    description: 'Allergens that can be attached to ingredients. Meals inherit them automatically.',
    columns: [nameCol],
    fields: [{ name: 'name', label: 'Allergen name', type: 'text', required: true }],
  },

  ingredients: {
    title: 'Ingredients', itemLabel: 'ingredient', path: 'ingredients', wide: true,
    description: 'Ingredients with nutrition per 100 g/ml. Recipe and meal nutrition are calculated from these values.',
    columns: [
      nameCol,
      { key: 'category', header: 'Category', render: (r) => r.category ?? '-' },
      { key: 'dietType', header: 'Diet', render: (r) => dietBadge(r.dietType) },
      { key: 'kcal', header: 'kcal/100g', render: (r) => (r.nutrition ? num(r.nutrition.caloriesKcal) : <Badge tone="amber">No data</Badge>) },
      { key: 'protein', header: 'Protein g', render: (r) => (r.nutrition ? num(r.nutrition.proteinG) : '-') },
      { key: 'allergens', header: 'Allergens', render: (r) => (r.allergens.length ? r.allergens.map((a) => a.name).join(', ') : '-') },
      statusCol,
    ],
    toForm: (r) => ({ allergenIds: r.allergens.map((a) => a.id) }),
    fields: [
      { name: 'name', label: 'Ingredient name', type: 'text', required: true },
      { name: 'category', label: 'Category', type: 'text', placeholder: 'Protein, Grain, Vegetable...' },
      { name: 'dietType', label: 'Dietary type', type: 'select', required: true, default: 'VEG', options: DIET_OPTIONS },
      active,
      {
        name: 'nutrition', label: 'Nutrition per 100 g / 100 ml', type: 'group',
        help: 'Enter verified values (e.g. from a nutrition database or product label).',
        fields: [
          { name: 'caloriesKcal', label: 'Calories (kcal)', type: 'number', min: 0, default: 0 },
          { name: 'proteinG', label: 'Protein (g)', type: 'number', min: 0, default: 0 },
          { name: 'carbsG', label: 'Carbs (g)', type: 'number', min: 0, default: 0 },
          { name: 'fatG', label: 'Fat (g)', type: 'number', min: 0, default: 0 },
          { name: 'fiberG', label: 'Fiber (g)', type: 'number', min: 0, default: 0 },
          { name: 'sugarG', label: 'Sugar (g)', type: 'number', min: 0, default: 0 },
          { name: 'sodiumMg', label: 'Sodium (mg)', type: 'number', min: 0, default: 0 },
        ],
      },
      { name: 'allergenIds', label: 'Contains allergens', type: 'multiselect', optionsFrom: { path: 'allergens' }, emptyText: 'No allergens defined yet (add them under Allergens).' },
    ],
  },

  recipes: {
    title: 'Recipes', itemLabel: 'recipe', path: 'recipes', wide: true,
    description: 'Recipes with ingredient quantities and preparation steps. Nutrition is calculated automatically.',
    columns: [
      nameCol,
      { key: 'servings', header: 'Servings' },
      { key: 'ing', header: 'Ingredients', render: (r) => r.ingredients.length },
      { key: 'kcal', header: 'kcal / serving', render: (r) => num(r.nutrition.perServing.calories) },
      { key: 'macros', header: 'P / C / F (g)', render: (r) => `${num(r.nutrition.perServing.protein)} / ${num(r.nutrition.perServing.carbs)} / ${num(r.nutrition.perServing.fat)}` },
      { key: 'warn', header: '', render: (r) => missingBadge(r.nutrition.missingNutrition) },
      statusCol,
    ],
    fields: [
      { name: 'name', label: 'Recipe name', type: 'text', required: true },
      { name: 'servings', label: 'Servings produced', type: 'number', required: true, min: 1, step: 1, default: 1 },
      { name: 'description', label: 'Description', type: 'text' },
      active,
      {
        name: 'ingredients', label: 'Ingredients', type: 'rows', addLabel: 'Add ingredient', initialRows: [{}],
        help: 'Quantity in grams (or ml). Nutrition = sum of (quantity / 100 x ingredient nutrition).',
        fields: [
          { name: 'ingredientId', label: 'Ingredient', type: 'select', required: true, optionsFrom: { path: 'ingredients' }, placeholder: 'Select ingredient' },
          { name: 'quantityG', label: 'Quantity (g)', type: 'number', required: true, min: 0.01 },
        ],
      },
      { name: 'instructions', label: 'Preparation instructions', type: 'textarea' },
    ],
  },

  'meal-categories': {
    title: 'Meal Categories', itemLabel: 'category', path: 'meal-categories',
    description: 'Group meals (e.g. Breakfast, Lunch, Snacks).',
    columns: [nameCol, { key: 'sortOrder', header: 'Order' }, statusCol],
    fields: [
      { name: 'name', label: 'Category name', type: 'text', required: true },
      { name: 'sortOrder', label: 'Display order', type: 'number', step: 1, default: 0 },
      active,
    ],
  },

  meals: {
    title: 'Meals', itemLabel: 'meal', path: 'meals', wide: true,
    description: 'Meal catalog with recipes, portion variants, pricing and customizations.',
    columns: [
      { key: 'name', header: 'Name', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.category?.name ?? 'Uncategorised'}</div></div> },
      { key: 'dietType', header: 'Diet', render: (r) => dietBadge(r.dietType) },
      { key: 'variants', header: 'Variants / price', render: (r) => r.variants.map((v) => <div key={v.id}>{v.name}: {money(v.price)}</div>) },
      { key: 'kcal', header: 'kcal (base)', render: (r) => (r.recipes.length ? num(r.nutrition.base.calories) : '-') },
      { key: 'allergens', header: 'Allergens', render: (r) => (r.allergens.length ? r.allergens.join(', ') : '-') },
      { key: 'warn', header: '', render: (r) => missingBadge(r.nutrition.missingNutrition) },
      statusCol,
    ],
    fields: [
      { name: 'name', label: 'Meal name', type: 'text', required: true },
      { name: 'categoryId', label: 'Category', type: 'select', optionsFrom: { path: 'meal-categories' }, placeholder: 'None' },
      { name: 'dietType', label: 'Dietary type', type: 'select', required: true, default: 'VEG', options: DIET_OPTIONS },
      { name: 'description', label: 'Description', type: 'text' },
      active,
      {
        name: 'recipes', label: 'Recipes in this meal', type: 'rows', addLabel: 'Add recipe',
        help: 'Nutrition and allergens are derived from these recipes. Without recipes no nutrition is shown.',
        fields: [
          { name: 'recipeId', label: 'Recipe', type: 'select', required: true, optionsFrom: { path: 'recipes' }, placeholder: 'Select recipe' },
          { name: 'servings', label: 'Servings per portion', type: 'number', min: 0.01, default: 1 },
        ],
      },
      {
        name: 'variants', label: 'Variants (portion size and price)', type: 'rows', addLabel: 'Add variant',
        initialRows: [{ name: 'Regular', portionMultiplier: 1 }],
        itemDefault: { portionMultiplier: 1, isActive: true },
        fields: [
          { name: 'name', label: 'Variant name', type: 'text', required: true, placeholder: 'Regular / Large' },
          { name: 'portionMultiplier', label: 'Portion multiplier', type: 'number', min: 0.01, default: 1, help: '1 = standard; 1.5 = 50% larger' },
          { name: 'price', label: 'Price', type: 'number', required: true, min: 0 },
          { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
        ],
      },
      {
        name: 'customizationGroups', label: 'Customizations and add-ons', type: 'rows', addLabel: 'Add group',
        fields: [
          { name: 'name', label: 'Group name', type: 'text', required: true, placeholder: 'Add-ons' },
          { name: 'maxSelect', label: 'Max selections', type: 'number', step: 1, min: 1, default: 1 },
          { name: 'isRequired', label: 'Required', type: 'checkbox' },
          {
            name: 'options', label: 'Options', type: 'rows', addLabel: 'Add option',
            fields: [
              { name: 'name', label: 'Option name', type: 'text', required: true },
              { name: 'priceDelta', label: 'Extra price', type: 'number', default: 0 },
            ],
          },
        ],
      },
    ],
  },

  'diet-templates': {
    title: 'Nutrition', itemLabel: 'diet template', path: 'diet-templates',
    description: 'Diet templates with daily nutrition targets. Targets are estimates, not medical prescriptions.',
    columns: [
      nameCol,
      { key: 'goal', header: 'Goal', render: (r) => r.goal ?? '-' },
      { key: 'kcal', header: 'Calories', render: (r) => (r.target ? `${r.target.caloriesKcal} kcal` : '-') },
      { key: 'macros', header: 'P / C / F (g)', render: (r) => (r.target ? `${r.target.proteinG} / ${r.target.carbsG} / ${r.target.fatG}` : '-') },
      statusCol,
    ],
    fields: [
      { name: 'name', label: 'Template name', type: 'text', required: true },
      { name: 'goal', label: 'Goal', type: 'text', placeholder: 'Fat loss, Muscle gain, Maintenance' },
      { name: 'description', label: 'Description', type: 'text' },
      active,
      {
        name: 'target', label: 'Daily nutrition targets', type: 'group',
        fields: [
          { name: 'caloriesKcal', label: 'Calories (kcal)', type: 'number', required: true, min: 500, step: 1 },
          { name: 'proteinG', label: 'Protein (g)', type: 'number', required: true, min: 0, step: 1 },
          { name: 'carbsG', label: 'Carbs (g)', type: 'number', required: true, min: 0, step: 1 },
          { name: 'fatG', label: 'Fat (g)', type: 'number', required: true, min: 0, step: 1 },
        ],
      },
    ],
  },

  'subscription-plans': {
    title: 'Subscription Plans', itemLabel: 'plan', path: 'subscription-plans',
    description: 'Configure the daily, weekly and monthly plans customers can subscribe to.',
    columns: [
      nameCol,
      { key: 'billingCycle', header: 'Cycle', render: (r) => r.billingCycle.charAt(0) + r.billingCycle.slice(1).toLowerCase() },
      { key: 'durationDays', header: 'Duration', render: (r) => `${r.durationDays} day(s)` },
      { key: 'mealsPerDay', header: 'Meals/day' },
      { key: 'price', header: 'Price', render: (r) => money(r.price) },
      statusCol,
    ],
    fields: [
      { name: 'name', label: 'Plan name', type: 'text', required: true },
      { name: 'billingCycle', label: 'Billing cycle', type: 'select', required: true, default: 'WEEKLY', options: [{ value: 'DAILY', label: 'Daily' }, { value: 'WEEKLY', label: 'Weekly' }, { value: 'MONTHLY', label: 'Monthly' }] },
      { name: 'durationDays', label: 'Duration (days)', type: 'number', required: true, min: 1, step: 1 },
      { name: 'mealsPerDay', label: 'Meals per day', type: 'number', required: true, min: 1, step: 1, default: 1 },
      { name: 'price', label: 'Price', type: 'number', required: true, min: 0 },
      { name: 'description', label: 'Description', type: 'text' },
      active,
    ],
  },

  'delivery-slots': {
    title: 'Delivery Settings', itemLabel: 'delivery slot', path: 'delivery-slots',
    description: 'Time windows customers can choose for delivery (24-hour time).',
    columns: [nameCol, { key: 'window', header: 'Window', render: (r) => `${r.startTime} - ${r.endTime}` }, statusCol],
    fields: [
      { name: 'name', label: 'Slot name', type: 'text', required: true, placeholder: 'Morning' },
      { name: 'startTime', label: 'Start (HH:MM)', type: 'text', required: true, placeholder: '07:00', pattern: TIME, patternMessage: 'Use 24-hour HH:MM' },
      { name: 'endTime', label: 'End (HH:MM)', type: 'text', required: true, placeholder: '09:00', pattern: TIME, patternMessage: 'Use 24-hour HH:MM' },
      active,
    ],
  },

  ads: {
    title: 'App Ads', itemLabel: 'app ad', path: 'ads', wide: true,
    description: 'Upload scheduled promotional banners shown in the Customer App during a specific date & time window.',
    columns: [
      { key: 'title', header: 'Title', render: (r) => <span className="font-medium">{r.title}</span> },
      { key: 'placement', header: 'Placement', render: (r) => <Badge tone="blue">{r.placement}</Badge> },
      { key: 'durationSeconds', header: 'Slide Secs', render: (r) => `${r.durationSeconds}s` },
      { key: 'startAt', header: 'Start', render: (r) => new Date(r.startAt).toLocaleString() },
      { key: 'endAt', header: 'End', render: (r) => new Date(r.endAt).toLocaleString() },
      statusCol,
    ],
    fields: [
      { name: 'title', label: 'Ad title', type: 'text', required: true, placeholder: 'Weekend 20% Off' },
      { name: 'placement', label: 'App placement', type: 'select', required: true, default: 'HOME_TOP', options: [{ value: 'HOME_TOP', label: 'Home Top Banner' }, { value: 'MENU_TOP', label: 'Menu Top Banner' }] },
      { name: 'durationSeconds', label: 'Show duration (seconds per slide)', type: 'number', required: true, min: 2, max: 60, step: 1, default: 5 },
      { name: 'linkUrl', label: 'Tap link URL (optional)', type: 'text', placeholder: 'https://...' },
      { name: 'startAt', label: 'Start date & time', type: 'datetime-local', required: true },
      { name: 'endAt', label: 'End date & time', type: 'datetime-local', required: true },
      { name: 'imageUrl', label: 'Ad banner image', type: 'imageUpload', required: true },
      active,
    ],
  },
};
