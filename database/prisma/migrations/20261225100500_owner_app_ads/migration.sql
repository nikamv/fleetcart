-- Scheduled App Ads managed by Super Admin (Owner)
CREATE TABLE IF NOT EXISTS "ow_app_ads" (
  "id" UUID NOT NULL,
  "business_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "image_url" TEXT NOT NULL,
  "placement" TEXT NOT NULL DEFAULT 'HOME_TOP',
  "link_url" TEXT,
  "duration_seconds" INTEGER NOT NULL DEFAULT 5,
  "start_at" TIMESTAMPTZ(6) NOT NULL,
  "end_at" TIMESTAMPTZ(6) NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "ow_app_ads_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ow_app_ads_business_id_is_active_start_at_end_at_idx"
  ON "ow_app_ads"("business_id", "is_active", "start_at", "end_at");

ALTER TABLE "ow_app_ads"
  ADD CONSTRAINT "ow_app_ads_business_id_fkey"
  FOREIGN KEY ("business_id") REFERENCES "ow_businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
