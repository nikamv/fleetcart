-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('MEAL', 'GROCERY', 'SUPPLEMENT', 'B2B_BULK', 'COMBO');

-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('B2C', 'B2B');

-- CreateEnum
CREATE TYPE "DispatchStatus" AS ENUM ('PINGED', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "LedgerStatus" AS ENUM ('PENDING', 'PAID');

-- CreateEnum
CREATE TYPE "PayoutTargetType" AS ENUM ('BRANCH', 'PARTNER');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'PICKED_UP';

-- AlterTable
ALTER TABLE "co_meals" ADD COLUMN     "attributes" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "b2b_min_qty" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "b2b_price" DECIMAL(12,2),
ADD COLUMN     "images" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "is_b2b_only" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_combo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_trending" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "order_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "product_type" "ProductType" NOT NULL DEFAULT 'MEAL';

-- AlterTable
ALTER TABLE "co_orders" ADD COLUMN     "accepted_at" TIMESTAMPTZ(6),
ADD COLUMN     "branch_net_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "delivered_at" TIMESTAMPTZ(6),
ADD COLUMN     "delivery_lat" DOUBLE PRECISION,
ADD COLUMN     "delivery_lng" DOUBLE PRECISION,
ADD COLUMN     "delivery_otp" VARCHAR(6),
ADD COLUMN     "order_type" "OrderType" NOT NULL DEFAULT 'B2C',
ADD COLUMN     "out_for_delivery_at" TIMESTAMPTZ(6),
ADD COLUMN     "owner_commission_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "owner_commission_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "partner_id" UUID,
ADD COLUMN     "partner_payout_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "picked_up_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "kc_kitchens" ADD COLUMN     "commission_pct" DECIMAL(5,2) NOT NULL DEFAULT 15,
ADD COLUMN     "delivery_radius_km" DOUBLE PRECISION NOT NULL DEFAULT 10,
ADD COLUMN     "image_url" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 4.5,
ADD COLUMN     "supports_b2b" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "supports_b2c" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "co_combo_items" (
    "id" UUID NOT NULL,
    "combo_product_id" UUID NOT NULL,
    "child_product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_combo_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dp_partners" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "is_approved" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_online" BOOLEAN NOT NULL DEFAULT false,
    "is_busy" BOOLEAN NOT NULL DEFAULT false,
    "current_lat" DOUBLE PRECISION,
    "current_lng" DOUBLE PRECISION,
    "last_location_at" TIMESTAMPTZ(6),
    "vehicle_type" TEXT,
    "vehicle_number" TEXT,
    "push_token" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "dp_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_order_dispatches" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "status" "DispatchStatus" NOT NULL DEFAULT 'PINGED',
    "distance_km" DOUBLE PRECISION,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_order_dispatches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ow_payout_batches" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "target_type" "PayoutTargetType" NOT NULL,
    "target_id" UUID NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "utr_reference" TEXT,
    "notes" TEXT,
    "paid_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_payout_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kc_branch_ledger" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "gross_amount" DECIMAL(12,2) NOT NULL,
    "commission_pct" DECIMAL(5,2) NOT NULL,
    "commission_amount" DECIMAL(12,2) NOT NULL,
    "net_amount" DECIMAL(12,2) NOT NULL,
    "status" "LedgerStatus" NOT NULL DEFAULT 'PENDING',
    "payout_batch_id" UUID,
    "settled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_branch_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dp_partner_ledger" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "payout_amount" DECIMAL(12,2) NOT NULL,
    "distance_km" DOUBLE PRECISION,
    "status" "LedgerStatus" NOT NULL DEFAULT 'PENDING',
    "payout_batch_id" UUID,
    "settled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "dp_partner_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "co_combo_items_child_product_id_idx" ON "co_combo_items"("child_product_id");

-- CreateIndex
CREATE UNIQUE INDEX "co_combo_items_combo_product_id_child_product_id_key" ON "co_combo_items"("combo_product_id", "child_product_id");

-- CreateIndex
CREATE UNIQUE INDEX "dp_partners_email_key" ON "dp_partners"("email");

-- CreateIndex
CREATE INDEX "dp_partners_business_id_is_approved_is_active_idx" ON "dp_partners"("business_id", "is_approved", "is_active");

-- CreateIndex
CREATE INDEX "dp_partners_is_online_is_busy_current_lat_current_lng_idx" ON "dp_partners"("is_online", "is_busy", "current_lat", "current_lng");

-- CreateIndex
CREATE INDEX "co_order_dispatches_partner_id_status_expires_at_idx" ON "co_order_dispatches"("partner_id", "status", "expires_at");

-- CreateIndex
CREATE INDEX "co_order_dispatches_order_id_status_idx" ON "co_order_dispatches"("order_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "co_order_dispatches_order_id_partner_id_key" ON "co_order_dispatches"("order_id", "partner_id");

-- CreateIndex
CREATE INDEX "ow_payout_batches_business_id_target_type_target_id_idx" ON "ow_payout_batches"("business_id", "target_type", "target_id");

-- CreateIndex
CREATE UNIQUE INDEX "kc_branch_ledger_order_id_key" ON "kc_branch_ledger"("order_id");

-- CreateIndex
CREATE INDEX "kc_branch_ledger_business_id_kitchen_id_status_idx" ON "kc_branch_ledger"("business_id", "kitchen_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "dp_partner_ledger_order_id_key" ON "dp_partner_ledger"("order_id");

-- CreateIndex
CREATE INDEX "dp_partner_ledger_business_id_partner_id_status_idx" ON "dp_partner_ledger"("business_id", "partner_id", "status");

-- CreateIndex
CREATE INDEX "co_meals_business_id_is_active_is_trending_idx" ON "co_meals"("business_id", "is_active", "is_trending");

-- CreateIndex
CREATE INDEX "co_orders_kitchen_id_status_placed_at_idx" ON "co_orders"("kitchen_id", "status", "placed_at");

-- CreateIndex
CREATE INDEX "co_orders_partner_id_status_idx" ON "co_orders"("partner_id", "status");

-- AddForeignKey
ALTER TABLE "co_combo_items" ADD CONSTRAINT "co_combo_items_combo_product_id_fkey" FOREIGN KEY ("combo_product_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_combo_items" ADD CONSTRAINT "co_combo_items_child_product_id_fkey" FOREIGN KEY ("child_product_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_orders" ADD CONSTRAINT "co_orders_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "dp_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dp_partners" ADD CONSTRAINT "dp_partners_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_order_dispatches" ADD CONSTRAINT "co_order_dispatches_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "co_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_order_dispatches" ADD CONSTRAINT "co_order_dispatches_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "dp_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ow_payout_batches" ADD CONSTRAINT "ow_payout_batches_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_branch_ledger" ADD CONSTRAINT "kc_branch_ledger_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_branch_ledger" ADD CONSTRAINT "kc_branch_ledger_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_branch_ledger" ADD CONSTRAINT "kc_branch_ledger_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "co_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_branch_ledger" ADD CONSTRAINT "kc_branch_ledger_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "ow_payout_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dp_partner_ledger" ADD CONSTRAINT "dp_partner_ledger_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dp_partner_ledger" ADD CONSTRAINT "dp_partner_ledger_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "dp_partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dp_partner_ledger" ADD CONSTRAINT "dp_partner_ledger_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "co_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dp_partner_ledger" ADD CONSTRAINT "dp_partner_ledger_payout_batch_id_fkey" FOREIGN KEY ("payout_batch_id") REFERENCES "ow_payout_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Trigram search indexes for fast product and branch name matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "co_meals_name_trgm_idx" ON "co_meals" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "kc_kitchens_name_trgm_idx" ON "kc_kitchens" USING GIN ("name" gin_trgm_ops);
