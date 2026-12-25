-- Base distance (km) threshold for flat base delivery fee before per-km rate applies
ALTER TABLE "kc_kitchens" ADD COLUMN IF NOT EXISTS "delivery_base_km" DOUBLE PRECISION NOT NULL DEFAULT 2;
