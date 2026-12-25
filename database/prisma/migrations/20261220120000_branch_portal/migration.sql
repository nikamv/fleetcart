-- AlterTable
ALTER TABLE "co_meal_customization_options" ADD COLUMN     "calories" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "carbs_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "fat_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "protein_g" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "co_meals" ADD COLUMN     "base_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "calories" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "carbs_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "fat_g" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "kitchen_id" UUID,
ADD COLUMN     "protein_g" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "cs_users" ADD COLUMN     "daily_calories" INTEGER,
ADD COLUMN     "goal" TEXT,
ADD COLUMN     "kitchen_id" UUID,
ADD COLUMN     "notes" TEXT,
ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "co_meals_kitchen_id_idx" ON "co_meals"("kitchen_id");

-- CreateIndex
CREATE INDEX "cs_users_kitchen_id_idx" ON "cs_users"("kitchen_id");

-- AddForeignKey
ALTER TABLE "co_meals" ADD CONSTRAINT "co_meals_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cs_users" ADD CONSTRAINT "cs_users_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

