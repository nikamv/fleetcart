-- CreateEnum
CREATE TYPE "DietType" AS ENUM ('VEG', 'NON_VEG', 'EGG', 'VEGAN');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');

-- AlterTable
ALTER TABLE "co_meals" ADD COLUMN     "category_id" UUID,
ADD COLUMN     "diet_type" "DietType" NOT NULL DEFAULT 'VEG';

-- AlterTable
ALTER TABLE "co_subscription_plans" ADD COLUMN     "description" TEXT,
ADD COLUMN     "duration_days" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "meals_per_day" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "co_allergens" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_allergens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_ingredients" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "diet_type" "DietType" NOT NULL DEFAULT 'VEG',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_ingredient_nutrition" (
    "id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "calories_kcal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "protein_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "carbs_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "fat_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "fiber_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sugar_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sodium_mg" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_ingredient_nutrition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_ingredient_allergens" (
    "id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "allergen_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_ingredient_allergens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_recipes" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "servings" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_recipe_ingredients" (
    "id" UUID NOT NULL,
    "recipe_id" UUID NOT NULL,
    "ingredient_id" UUID NOT NULL,
    "quantity_g" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_recipe_ingredients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meal_categories" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meal_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meal_recipes" (
    "id" UUID NOT NULL,
    "meal_id" UUID NOT NULL,
    "recipe_id" UUID NOT NULL,
    "servings" DECIMAL(6,2) NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meal_recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meal_variants" (
    "id" UUID NOT NULL,
    "meal_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "portion_multiplier" DECIMAL(5,2) NOT NULL DEFAULT 1,
    "price" DECIMAL(12,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meal_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meal_customization_groups" (
    "id" UUID NOT NULL,
    "meal_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "max_select" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meal_customization_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meal_customization_options" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_delta" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meal_customization_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kc_meal_availability" (
    "id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "meal_id" UUID NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_meal_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_diet_templates" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "goal" TEXT,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_diet_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_nutrition_targets" (
    "id" UUID NOT NULL,
    "diet_template_id" UUID NOT NULL,
    "calories_kcal" INTEGER NOT NULL,
    "protein_g" INTEGER NOT NULL,
    "carbs_g" INTEGER NOT NULL,
    "fat_g" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_nutrition_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_delivery_slots" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_delivery_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cs_users" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cs_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_orders" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "total_amount" DECIMAL(12,2) NOT NULL,
    "placed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "co_allergens_business_id_name_key" ON "co_allergens"("business_id", "name");

-- CreateIndex
CREATE INDEX "co_ingredients_business_id_is_active_idx" ON "co_ingredients"("business_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "co_ingredients_business_id_name_key" ON "co_ingredients"("business_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "co_ingredient_nutrition_ingredient_id_key" ON "co_ingredient_nutrition"("ingredient_id");

-- CreateIndex
CREATE INDEX "co_ingredient_allergens_allergen_id_idx" ON "co_ingredient_allergens"("allergen_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_ingredient_allergens_ingredient_id_allergen_id_key" ON "co_ingredient_allergens"("ingredient_id", "allergen_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_recipes_business_id_name_key" ON "co_recipes"("business_id", "name");

-- CreateIndex
CREATE INDEX "co_recipe_ingredients_ingredient_id_idx" ON "co_recipe_ingredients"("ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_recipe_ingredients_recipe_id_ingredient_id_key" ON "co_recipe_ingredients"("recipe_id", "ingredient_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_meal_categories_business_id_name_key" ON "co_meal_categories"("business_id", "name");

-- CreateIndex
CREATE INDEX "co_meal_recipes_recipe_id_idx" ON "co_meal_recipes"("recipe_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_meal_recipes_meal_id_recipe_id_key" ON "co_meal_recipes"("meal_id", "recipe_id");

-- CreateIndex
CREATE INDEX "co_meal_variants_meal_id_idx" ON "co_meal_variants"("meal_id");

-- CreateIndex
CREATE INDEX "co_meal_customization_groups_meal_id_idx" ON "co_meal_customization_groups"("meal_id");

-- CreateIndex
CREATE INDEX "co_meal_customization_options_group_id_idx" ON "co_meal_customization_options"("group_id");

-- CreateIndex
CREATE INDEX "kc_meal_availability_meal_id_idx" ON "kc_meal_availability"("meal_id");

-- CreateIndex
CREATE UNIQUE INDEX "kc_meal_availability_kitchen_id_meal_id_key" ON "kc_meal_availability"("kitchen_id", "meal_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_diet_templates_business_id_name_key" ON "co_diet_templates"("business_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "co_nutrition_targets_diet_template_id_key" ON "co_nutrition_targets"("diet_template_id");

-- CreateIndex
CREATE INDEX "co_delivery_slots_business_id_idx" ON "co_delivery_slots"("business_id");

-- CreateIndex
CREATE UNIQUE INDEX "cs_users_email_key" ON "cs_users"("email");

-- CreateIndex
CREATE INDEX "cs_users_business_id_idx" ON "cs_users"("business_id");

-- CreateIndex
CREATE INDEX "co_orders_business_id_status_idx" ON "co_orders"("business_id", "status");

-- CreateIndex
CREATE INDEX "co_orders_kitchen_id_idx" ON "co_orders"("kitchen_id");

-- CreateIndex
CREATE INDEX "co_orders_customer_id_idx" ON "co_orders"("customer_id");

-- CreateIndex
CREATE INDEX "co_meals_category_id_idx" ON "co_meals"("category_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_meals_business_id_name_key" ON "co_meals"("business_id", "name");

-- AddForeignKey
ALTER TABLE "co_allergens" ADD CONSTRAINT "co_allergens_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_ingredients" ADD CONSTRAINT "co_ingredients_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_ingredient_nutrition" ADD CONSTRAINT "co_ingredient_nutrition_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "co_ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_ingredient_allergens" ADD CONSTRAINT "co_ingredient_allergens_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "co_ingredients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_ingredient_allergens" ADD CONSTRAINT "co_ingredient_allergens_allergen_id_fkey" FOREIGN KEY ("allergen_id") REFERENCES "co_allergens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_recipes" ADD CONSTRAINT "co_recipes_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_recipe_ingredients" ADD CONSTRAINT "co_recipe_ingredients_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "co_recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_recipe_ingredients" ADD CONSTRAINT "co_recipe_ingredients_ingredient_id_fkey" FOREIGN KEY ("ingredient_id") REFERENCES "co_ingredients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_categories" ADD CONSTRAINT "co_meal_categories_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meals" ADD CONSTRAINT "co_meals_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "co_meal_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_recipes" ADD CONSTRAINT "co_meal_recipes_meal_id_fkey" FOREIGN KEY ("meal_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_recipes" ADD CONSTRAINT "co_meal_recipes_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "co_recipes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_variants" ADD CONSTRAINT "co_meal_variants_meal_id_fkey" FOREIGN KEY ("meal_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_customization_groups" ADD CONSTRAINT "co_meal_customization_groups_meal_id_fkey" FOREIGN KEY ("meal_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meal_customization_options" ADD CONSTRAINT "co_meal_customization_options_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "co_meal_customization_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_meal_availability" ADD CONSTRAINT "kc_meal_availability_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_meal_availability" ADD CONSTRAINT "kc_meal_availability_meal_id_fkey" FOREIGN KEY ("meal_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_diet_templates" ADD CONSTRAINT "co_diet_templates_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_nutrition_targets" ADD CONSTRAINT "co_nutrition_targets_diet_template_id_fkey" FOREIGN KEY ("diet_template_id") REFERENCES "co_diet_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_delivery_slots" ADD CONSTRAINT "co_delivery_slots_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cs_users" ADD CONSTRAINT "cs_users_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_orders" ADD CONSTRAINT "co_orders_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_orders" ADD CONSTRAINT "co_orders_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_orders" ADD CONSTRAINT "co_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "cs_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

