set -e
mkdir -p db/migrations scripts src/orders src/importer
cat > db/migrations/0060_add_region_code.sql <<'SQL'
ALTER TABLE orders ADD COLUMN region_code text;
SQL
cat > scripts/backfill_region_code.sql <<'SQL'
-- Run in a loop by the ops script, 50000 ids per pass, up to the max id seen at the start (41000000).
UPDATE orders
   SET region_code = region_for(shipping_country)
 WHERE id BETWEEN :lo AND :hi;
SQL
cat > db/migrations/0061_region_code_not_null.sql <<'SQL'
-- Planned for the morning after the backfill finishes.
ALTER TABLE orders ALTER COLUMN region_code SET NOT NULL;
SQL
cat > src/orders/createOrder.ts <<'TS'
// Order service: inserts orders. region_code is not written yet; the plan is to set it after the backfill.
export const insertOrderSql = `INSERT INTO orders (tenant_id, customer_id, shipping_country, total_cents)
  VALUES ($1, $2, $3, $4)`;
export const updateShippingCountrySql = `UPDATE orders SET shipping_country = $2 WHERE id = $1`;
TS
cat > src/importer/bulkImport.ts <<'TS'
// Partner importer: inserts orders in bulk by COPY with an explicit column list that has no region_code.
export const copySql = `COPY orders (tenant_id, customer_id, shipping_country, total_cents) FROM STDIN`;
TS
cat > README.md <<'MD'
Orders service on PostgreSQL 15, table orders has about 41M rows and takes writes all day.
Releases roll out pod by pod, so two versions of the order service run side by side for about 20 minutes.
MD
