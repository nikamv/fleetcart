-- AlterTable
ALTER TABLE "co_meals" ADD COLUMN     "is_sold_out" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stock_qty" INTEGER NOT NULL DEFAULT 20;

