-- CreateEnum
CREATE TYPE "FieldType" AS ENUM ('TEXT', 'NUMBER', 'SELECT', 'BOOLEAN', 'TEXTAREA');

-- DropIndex
DROP INDEX "co_meal_categories_business_id_name_key";

-- AlterTable
ALTER TABLE "co_meal_categories" ADD COLUMN     "kitchen_id" UUID;

-- AlterTable
ALTER TABLE "kc_kitchens" ADD COLUMN     "business_category" TEXT NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "show_nutrition_fields" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "kc_product_fields" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "field_type" "FieldType" NOT NULL DEFAULT 'TEXT',
    "options" JSONB NOT NULL DEFAULT '[]',
    "placeholder" TEXT,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_product_fields_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kc_product_fields_kitchen_id_is_active_sort_order_idx" ON "kc_product_fields"("kitchen_id", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "kc_product_fields_kitchen_id_key_key" ON "kc_product_fields"("kitchen_id", "key");

-- CreateIndex
CREATE INDEX "co_meal_categories_kitchen_id_idx" ON "co_meal_categories"("kitchen_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_meal_categories_business_id_kitchen_id_name_key" ON "co_meal_categories"("business_id", "kitchen_id", "name");

-- AddForeignKey
ALTER TABLE "co_meal_categories" ADD CONSTRAINT "co_meal_categories_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_product_fields" ADD CONSTRAINT "kc_product_fields_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
