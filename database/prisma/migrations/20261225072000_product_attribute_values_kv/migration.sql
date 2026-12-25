-- Normalized key-value pair table for branch-customizable product attributes
CREATE TABLE IF NOT EXISTS "co_product_attribute_values" (
  "id" UUID NOT NULL,
  "product_id" UUID NOT NULL,
  "field_id" UUID,
  "attr_key" TEXT NOT NULL,
  "attr_label" TEXT,
  "attr_value" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "co_product_attribute_values_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "co_product_attribute_values_product_id_attr_key_key"
  ON "co_product_attribute_values"("product_id", "attr_key");

CREATE INDEX IF NOT EXISTS "co_product_attribute_values_attr_key_attr_value_idx"
  ON "co_product_attribute_values"("attr_key", "attr_value");

ALTER TABLE "co_product_attribute_values"
  ADD CONSTRAINT "co_product_attribute_values_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "co_meals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "co_product_attribute_values"
  ADD CONSTRAINT "co_product_attribute_values_field_id_fkey"
  FOREIGN KEY ("field_id") REFERENCES "kc_product_fields"("id") ON DELETE SET NULL ON UPDATE CASCADE;
