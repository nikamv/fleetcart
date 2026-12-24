-- CreateEnum
CREATE TYPE "OwnerRole" AS ENUM ('OWNER');

-- CreateEnum
CREATE TYPE "KitchenStaffRole" AS ENUM ('KITCHEN_MANAGER', 'KITCHEN_STAFF');

-- CreateEnum
CREATE TYPE "BillingCycle" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

-- CreateTable
CREATE TABLE "ow_users" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "OwnerRole" NOT NULL DEFAULT 'OWNER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ow_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ow_businesses" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "legal_name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_businesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ow_business_settings" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_business_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ow_audit_logs" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ow_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kc_kitchens" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address_line" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_kitchens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kc_staff" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "role" "KitchenStaffRole" NOT NULL DEFAULT 'KITCHEN_STAFF',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kc_staff_kitchens" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "kitchen_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kc_staff_kitchens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_meals" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_meals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "co_subscription_plans" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "billing_cycle" "BillingCycle" NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "co_subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ow_users_email_key" ON "ow_users"("email");

-- CreateIndex
CREATE INDEX "ow_users_business_id_idx" ON "ow_users"("business_id");

-- CreateIndex
CREATE UNIQUE INDEX "ow_profiles_user_id_key" ON "ow_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ow_business_settings_business_id_key" ON "ow_business_settings"("business_id");

-- CreateIndex
CREATE INDEX "ow_audit_logs_business_id_created_at_idx" ON "ow_audit_logs"("business_id", "created_at");

-- CreateIndex
CREATE INDEX "kc_kitchens_business_id_is_active_idx" ON "kc_kitchens"("business_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "kc_kitchens_business_id_code_key" ON "kc_kitchens"("business_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "kc_staff_email_key" ON "kc_staff"("email");

-- CreateIndex
CREATE INDEX "kc_staff_business_id_idx" ON "kc_staff"("business_id");

-- CreateIndex
CREATE INDEX "kc_staff_kitchens_kitchen_id_idx" ON "kc_staff_kitchens"("kitchen_id");

-- CreateIndex
CREATE UNIQUE INDEX "kc_staff_kitchens_staff_id_kitchen_id_key" ON "kc_staff_kitchens"("staff_id", "kitchen_id");

-- CreateIndex
CREATE INDEX "co_meals_business_id_is_active_idx" ON "co_meals"("business_id", "is_active");

-- CreateIndex
CREATE INDEX "co_subscription_plans_business_id_is_active_idx" ON "co_subscription_plans"("business_id", "is_active");

-- AddForeignKey
ALTER TABLE "ow_users" ADD CONSTRAINT "ow_users_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ow_profiles" ADD CONSTRAINT "ow_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "ow_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ow_business_settings" ADD CONSTRAINT "ow_business_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ow_audit_logs" ADD CONSTRAINT "ow_audit_logs_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ow_audit_logs" ADD CONSTRAINT "ow_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "ow_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_kitchens" ADD CONSTRAINT "kc_kitchens_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_staff" ADD CONSTRAINT "kc_staff_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_staff_kitchens" ADD CONSTRAINT "kc_staff_kitchens_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "kc_staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kc_staff_kitchens" ADD CONSTRAINT "kc_staff_kitchens_kitchen_id_fkey" FOREIGN KEY ("kitchen_id") REFERENCES "kc_kitchens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_meals" ADD CONSTRAINT "co_meals_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "co_subscription_plans" ADD CONSTRAINT "co_subscription_plans_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
