set -e
mkdir -p db src
cat > db/rls.sql <<'SQL'
CREATE ROLE app LOGIN PASSWORD 'from-secret-store';
CREATE TABLE invoices (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  amount_cents bigint NOT NULL
);
ALTER TABLE invoices OWNER TO app;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
SQL
cat > src/db.ts <<'TS'
export async function withTenant<T>(pool: Pool, tenantId: string, fn: (c: Client) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("SELECT set_config('app.tenant_id', $1, false)", [tenantId]);
    return await fn(client);
  } finally {
    client.release();
  }
}
TS
cat > README.md <<'MD'
Postgres behind PgBouncer in transaction pooling mode. Tenant id comes from the verified JWT.
MD
