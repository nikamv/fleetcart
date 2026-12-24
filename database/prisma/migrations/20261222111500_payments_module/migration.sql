-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('COD', 'ONLINE');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "co_payments" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "method" "PaymentMethod" NOT NULL DEFAULT 'COD',
    "provider" TEXT NOT NULL DEFAULT 'COD',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "transaction_ref" TEXT,
    "paid_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "co_payments_order_id_key" ON "co_payments"("order_id");

-- CreateIndex
CREATE INDEX "co_payments_business_id_status_idx" ON "co_payments"("business_id", "status");

-- CreateIndex
CREATE INDEX "co_payments_kitchen_id_method_status_idx" ON "co_payments"("kitchen_id", "method", "status");

-- CreateIndex
CREATE INDEX "co_payments_customer_id_idx" ON "co_payments"("customer_id");

-- AddForeignKey
ALTER TABLE "co_payments" ADD CONSTRAINT "co_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "co_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

