-- AlterTable
ALTER TABLE "co_orders" ADD COLUMN     "delivery_address" TEXT,
ADD COLUMN     "delivery_slot" TEXT,
ADD COLUMN     "items_summary" JSONB,
ADD COLUMN     "payment_method" TEXT;

