# Multi-tenancy

Tenant isolation is chosen from the largest tenant, the strictest contract and the team's operating capacity.

## Models

| Model | Isolation | Cost per tenant | Operations | Noisy neighbour |
| --- | --- | --- | --- | --- |
| Database per tenant | strongest | highest | many databases to patch and migrate | contained per database |
| Schema per tenant | strong logical | medium | migrations run per schema, catalog grows | shared instance resources |
| Shared tables with tenant key | logical, enforced by code and policy | lowest | one schema, one migration | one tenant can starve others |
| Hybrid: shared for most, dedicated for the large or regulated | mixed | mixed | two paths to run | contained for the big ones |

Elastic pools (Azure SQL) share compute across many tenant databases (check current docs).
Cosmos DB uses tenant as a partition key or one container or database per tenant, with throughput trade-offs (check current docs).
MongoDB uses a tenant field with a compound shard key or a database per tenant.

## Choosing

| Condition | Lean toward |
| --- | --- |
| Many small tenants, same schema | shared with tenant key |
| A few large or regulated tenants | database per tenant for them, hybrid |
| Contract demands data residency or separate keys | database per tenant |
| Tenant-specific schema changes | schema or database per tenant |
| Need to restore one tenant on its own | database per tenant |
| Team small, tenant count in the thousands | shared, with row-level security |

The tenant count and size spread are UNSET until the person supplies them.

## Shared tables rules

- Tenant id is the leading column of every primary key and every index that serves tenant queries.
- Foreign keys include the tenant id.
- Row-level security or an enforced query filter backs the application code ([relational-modelling.md](relational-modelling.md)).
- Tenant id comes from the verified token, never from the request body.
- Row-level security takes the tenant from a transaction-scoped setting and fails closed when it is missing ([relational-modelling.md](relational-modelling.md)).
- Cache keys, search indexes and queues include the tenant id.

```sql
CREATE INDEX orders_tenant_customer ON orders (tenant_id, customer_id, created_at DESC);
```

## Noisy neighbours

| Control | Applies to |
| --- | --- |
| Per-tenant rate limits at the API | all models |
| Separate pool or database for heavy tenants | hybrid |
| Hierarchical partition keys | Cosmos DB large tenants |
| Resource governor or workload groups | SQL Server (check current docs) |
| Statement timeouts and connection limits per role | PostgreSQL |
| Query timeouts and read preference | MongoDB |

Monitor per-tenant consumption so the first complaint is not the first signal.

## Moving a tenant

A design that cannot move a tenant from shared to dedicated is a trap.
Keep tenant id on every row so an export by tenant is a filter.
Test the move once on a copy.

## Data ownership and retention

- One owner service per tenant data set.
- Tenant offboarding has a defined deletion path across the primary store, caches, search and backups (backup handling is `database-operations`).
- Retention is set per data class, not per tenant, unless a contract says otherwise.
