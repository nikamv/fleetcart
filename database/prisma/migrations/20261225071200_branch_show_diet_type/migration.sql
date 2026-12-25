-- Add show_diet_type toggle per branch (defaults to false so non-meal businesses don't see Diet Type unless enabled)
ALTER TABLE "kc_kitchens" ADD COLUMN IF NOT EXISTS "show_diet_type" BOOLEAN NOT NULL DEFAULT false;
