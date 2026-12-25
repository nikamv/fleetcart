-- Add per-km delivery charge rate managed by branch users
ALTER TABLE "kc_kitchens" ADD COLUMN IF NOT EXISTS "delivery_charge_per_km" DECIMAL(10,2) NOT NULL DEFAULT 0;
