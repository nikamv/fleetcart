# Database Architecture

One PostgreSQL database, managed by Prisma (`database/prisma/schema.prisma`).

## Prefixes
- `ow_` Owner: users, profiles, businesses, settings, audit logs
- `kc_` Kitchen: kitchens, staff, assignments, inventory, production, tasks, quality, waste
- `cs_` Customer: users, profiles, addresses, fitness data, preferences, allergies, progress
- `co_` Common: ingredients, recipes, meals, plans, subscriptions, orders, payments, delivery, notifications, feedback

## Rules
UUID primary keys; `created_at`/`updated_at` (timestamptz, UTC); `Decimal` for money; `business_id` on business-owned data; `kitchen_id` on branch data; indexes on foreign keys; business timezone in `ow_business_settings.timezone`; cross-prefix foreign keys allowed.

## Implemented now
`ow_users, ow_profiles, ow_businesses, ow_business_settings, ow_audit_logs, kc_kitchens, kc_staff, kc_staff_kitchens`, plus minimal `co_meals` and `co_subscription_plans` (for dashboard counts; to be expanded).

## ER diagram (implemented core)
```mermaid
erDiagram
  ow_businesses ||--o{ ow_users : has
  ow_businesses ||--|| ow_business_settings : configures
  ow_businesses ||--o{ kc_kitchens : owns
  ow_businesses ||--o{ kc_staff : employs
  ow_businesses ||--o{ co_meals : offers
  ow_businesses ||--o{ co_subscription_plans : sells
  ow_businesses ||--o{ ow_audit_logs : logs
  ow_users ||--o| ow_profiles : has
  ow_users ||--o{ ow_audit_logs : acts
  kc_staff ||--o{ kc_staff_kitchens : assigned
  kc_kitchens ||--o{ kc_staff_kitchens : staffed_by
```

## Planned tables (not yet created)
- Kitchen: kc_inventory_stock, kc_stock_batches, kc_stock_movements, kc_production_batches, kc_production_batch_items, kc_tasks, kc_quality_checks, kc_waste_logs
- Customer: cs_users, cs_profiles, cs_addresses, cs_fitness_profiles, cs_goals, cs_preferences, cs_allergies, cs_ingredient_exclusions, cs_progress_logs
- Common: co_ingredients, co_ingredient_nutrition, co_allergens, co_recipes, co_recipe_versions, co_recipe_ingredients, co_meal_variants, co_meal_recipes, co_meal_customization_groups, co_meal_customization_options, co_diet_templates, co_nutrition_targets, co_dietitian_approvals, co_subscriptions, co_subscription_schedules, co_orders, co_order_items, co_order_status_history, co_payments, co_payment_transactions, co_refunds, co_delivery_slots, co_delivery_tasks, co_delivery_tracking, co_notifications, co_customer_feedback

## Migration status
No migration has been generated or applied yet (no PostgreSQL was available). After configuring `DATABASE_URL` run `npm run db:migrate`.