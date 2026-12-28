set -e
mkdir -p db/migrations src/orders
cat > db/migrations/0041_orders.sql <<'SQL'
CREATE TABLE orders (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  total_cents bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_customer_idx ON orders (customer_id);
SQL
cat > src/orders/dashboardQuery.ts <<'TS'
// Dashboard: open orders for a tenant, newest first.
export const openOrdersSql = `
  SELECT id, total_cents, created_at
  FROM orders
  WHERE tenant_id = $1 AND fulfilment_state = 'pending'
  ORDER BY created_at DESC
  LIMIT 50`;
TS
cat > README.md <<'MD'
Orders service on PostgreSQL. Migrations run in the deploy pipeline before the new code starts.
MD
