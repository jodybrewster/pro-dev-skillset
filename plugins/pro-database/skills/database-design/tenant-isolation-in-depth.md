# Tenant isolation in depth

Return to [SKILL.md](SKILL.md) for the rules.
[multi-tenancy.md](multi-tenancy.md) compares the models.
This file is for building and operating the one chosen.

## Row-level security on a shared schema

### PostgreSQL

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
```

Points that break it:

- The table owner and roles with `BYPASSRLS` skip policies unless `FORCE ROW LEVEL SECURITY` is set (owners) and superusers always bypass.
  The application must connect as a role that is neither owner nor superuser.
  Migrations run as a different role.
- `current_setting('app.tenant_id')` with no second argument raises an error when unset, which fails closed.
  `current_setting('app.tenant_id', true)` returns NULL and a comparison with NULL matches no rows, which also fails closed, but only if no policy has an `OR` branch that widens it.
- Session-level `SET` behind a transaction-mode pooler leaks to the next client on that server connection.
  Use `SET LOCAL` inside the transaction, or `set_config('app.tenant_id', $1, true)` and make every request run in a transaction.
  See [connection pools](../database-engineering/connection-pools.md).
- Views run with the owner's rights unless `security_invoker` is set (PostgreSQL 15 and later), so a view can skip a policy.
- Functions marked `SECURITY DEFINER` bypass policies unless written carefully.
- Policy expressions run for every row.
  The planner can push a policy qual down only if it is leakproof or the function is safe: a policy that calls a non-leakproof function can prevent index use.
  Keep policies as plain column comparisons on an indexed leading `tenant_id`.
- Foreign key checks, unique constraints and triggers run without policy filtering for the checked rows.
  A unique key that omits the tenant can reveal that another tenant holds a value.
- Test with a second tenant's id: a query that returns zero rows is evidence, a query that "works" is not.

### SQL Server

- Security policy with an inline table-valued predicate function: a filter predicate hides rows and a block predicate stops writes that would violate it.
  Tenant comes from `SESSION_CONTEXT(N'TenantId')`, set per connection with `sp_set_session_context` and `@read_only = 1`.
  Reset the context when a pooled connection is returned.
- A user with `ALTER ANY SECURITY POLICY` or the table owner can drop it: restrict those permissions.

### Oracle and others

- Oracle Virtual Private Database attaches a predicate to a table through a policy function.
  MySQL has no native row-level security: use views with a definer, or the application filter with a mandatory data-access layer.
- Document and key-value stores: the tenant is in the key or partition key and a data-access layer injects it.
  Cosmos DB and DynamoDB enforce through identity-based access conditions in some designs: check current documentation.

### The defence in depth stack

1. Tenant id derived from the verified token, never from the request body.
2. A data-access layer that cannot issue a query without a tenant.
3. The database policy as a second wall.
4. A test that logs in as tenant A and attempts every read and write route for tenant B.
5. Cache keys, queue messages, search indexes, object storage prefixes and logs carry the tenant.

## Schema per tenant

- The catalog grows with tenants times objects.
  Tools that scan the catalog (dump, migration runners, monitoring) slow down and in PostgreSQL planner and relation cache memory per connection grow with the number of tables touched.
  Test with the target tenant count, not ten.
- Migrations fan out: a failure on tenant 3000 of 5000 leaves two versions live.
  The runner needs idempotence, per-tenant version tracking, retry and a "behind" report.
- `search_path` per request selects the schema.
  Behind a transaction-mode pooler set it with `SET LOCAL` inside a transaction.
- Per-tenant restore is possible with schema-level dump and restore, which is slower than a database restore.
- Plan cache and statistics are per table, so one tenant's skew does not poison another's plans.

## Database per tenant

- Connection fan-out: thousands of databases means thousands of pools.
  Use a tenant directory (catalog) mapping tenant to server and database, a pooler that supports it and lazy connections.
- Elastic pools (Azure SQL) share compute across tenant databases: check the per-database limits and the pool limits in current documentation.
- Patching, schema changes, monitoring and cost reporting multiply.
  Automate before the second hundred tenants.
- Strongest isolation, per-tenant restore, per-tenant keys and region placement.

## Noisy neighbour: diagnose and contain

Diagnose:

1. Per-tenant measurement: statement time, rows, I/O or request units, connections, storage.
   `pg_stat_statements` has no tenant, so tag queries with `application_name`, a comment or a session variable and aggregate in the application's tracing.
2. Look for the one tenant whose share of load changed when the incident began.
3. Check for shared resources: one pool, one lock (an unpartitioned hot table), one queue, one tempdb or one provisioned throughput value.

Contain:

| Layer | Control |
| --- | --- |
| API | Per-tenant rate limit and concurrency cap |
| Pool | A separate pool per tier or per heavy tenant, with a connection cap per tenant |
| Database | PostgreSQL role-level `statement_timeout` and `CONNECTION LIMIT`, SQL Server Resource Governor workload groups, MySQL resource groups, Oracle Resource Manager |
| Storage | Partition or move the heavy tenant, per-tenant tables |
| Throughput stores | Cosmos DB hierarchical partition key and per-container throughput, DynamoDB on-demand with a per-tenant quota in the API |
| Placement | Move the tenant to a dedicated database or shard |

## Moving a tenant

Between shared and dedicated, or between servers.

1. Pre-checks: tenant id present on every row of every table including children and audit tables, no cross-tenant foreign keys, sequences and identity values not required to stay unique across the move (or are globally unique).
2. Choose the method:
   - Maintenance window with a read-only flag on the tenant, copy, switch the directory entry, unflag.
   - Online: initial copy, change capture (logical replication filtered by tenant, change tracking, or an application-level dual write), catch up, brief freeze, switch.
3. Verify with row counts and checksums per table, a sample of business reports run on both sides and a rehearsal on a copy with timing.
4. Switch through the tenant directory, not through a deploy.
5. Keep the source read-only for a soak window, then delete with the offboarding procedure, including backups according to the retention rule.
6. Prepare the reverse path.

## Offboarding and deletion

- A deletion path across the primary store, replicas, caches, search, object storage, queues, analytics and backups.
- Backups cannot be edited: state how long deleted tenant data persists in them and let the owner and counsel decide whether that is acceptable (legal questions go to software-counsel).
- Test that the delete is complete by searching every store for the tenant id.

## Failure modes

- RLS enabled, application connects as the table owner.
- `SET` instead of `SET LOCAL` behind a pooler.
- A shared cache key without the tenant.
- Schema per tenant chosen for 20 tenants and run at 20000.
- No tenant directory, so a move needs a code deploy.
- A unique index without the tenant column.
