# Three-Phase Development Plan

## Phase 1 - Owner Web (in progress)
Done: monorepo, API skeleton (health, error handling, auth middleware foundation), Prisma foundation schema, dashboard layout.
Next: owner login, business settings, kitchens, kitchen staff, ingredients and nutrition, allergens, recipes, meals/variants/pricing/customizations, diet templates, subscription plans, delivery slots, availability, customer/order overview, reports.

## Phase 2 - Cloud Kitchen Web (not started)
Login, dashboard, assigned orders and status, production planning and batches, recipe instructions, ingredient requirements, inventory, stock batches/expiry, movements and wastage, tasks, quality checks, packaging/dispatch, reports. All data scoped to assigned kitchens.

## Phase 3 - Customer Mobile (not started)
Expo + React Native: registration, profile, addresses, fitness profile and goals, preferences and allergies, estimated (non-medical) calorie/macro targets, recommendations, browsing/customization, cart/checkout, payments, subscriptions (pause/skip/renew), tracking, notifications, feedback and progress. Nutrition is calculated from recipe ingredients and quantities, never invented.