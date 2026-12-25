-- AlterTable
ALTER TABLE "co_meals" ADD COLUMN     "discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "co_orders" ADD COLUMN     "delivery_charge" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gst_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "gst_mode" TEXT NOT NULL DEFAULT 'EXCLUDE',
ADD COLUMN     "subtotal_amount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "kc_kitchens" ADD COLUMN     "delivery_charge_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "delivery_charge_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "free_delivery_above" DECIMAL(10,2),
ADD COLUMN     "gst_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gst_mode" TEXT NOT NULL DEFAULT 'EXCLUDE',
ADD COLUMN     "gst_percent" DECIMAL(5,2) NOT NULL DEFAULT 5,
ADD COLUMN     "pincode" TEXT,
ADD COLUMN     "prep_time_mins" INTEGER NOT NULL DEFAULT 30;
