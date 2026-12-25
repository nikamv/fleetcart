-- Add driving license number and terms acceptance timestamp to delivery partners
ALTER TABLE "dp_partners" ADD COLUMN IF NOT EXISTS "license_number" TEXT;
ALTER TABLE "dp_partners" ADD COLUMN IF NOT EXISTS "accepted_terms_at" TIMESTAMPTZ(6);
