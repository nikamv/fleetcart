-- AlterTable
ALTER TABLE "co_orders" ADD COLUMN     "delivery_location_url" TEXT;

-- AlterTable
ALTER TABLE "cs_users" ADD COLUMN     "address" TEXT,
ADD COLUMN     "location_url" TEXT;

-- CreateTable
CREATE TABLE "co_notifications" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "order_id" UUID,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "co_notifications_customer_id_is_read_idx" ON "co_notifications"("customer_id", "is_read");

-- AddForeignKey
ALTER TABLE "co_notifications" ADD CONSTRAINT "co_notifications_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "cs_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

