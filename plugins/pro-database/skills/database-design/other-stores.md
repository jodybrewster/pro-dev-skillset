# Other stores

Each specialised store answers one access pattern very well.
Each one also adds a second source of data, a sync path and an operations burden.

## When each earns its place

| Store | Earns its place when | The relational store can often do it when |
| --- | --- | --- |
| Key-value or cache (Redis, Azure Cache, Memcached) | repeated reads of the same key at a rate the primary cannot serve, session or lock data | the read rate is modest, an in-process cache or a read replica serves it |
| Search (OpenSearch, Elasticsearch, Azure AI Search) | relevance ranking, fuzzy and faceted text search, many filter combinations | simple prefix or full-text needs, PostgreSQL `tsvector` or SQL Server full-text |
| Vector (pgvector, dedicated vector store) | similarity search over embeddings | the corpus is small to mid size and pgvector in the existing PostgreSQL is enough, check current docs |
| Time-series (TimescaleDB, InfluxDB, Azure Data Explorer) | high-rate append-only measurements, rollups and retention by time | modest volumes with time-partitioned tables |
| Analytical or columnar (warehouse, ClickHouse, Synapse, Fabric) | large scans and aggregations over history that hurt the transactional store | a read replica or a nightly summary table covers the reports |

Never claim a volume threshold without the person's own figures.
Capacity numbers are assumptions until measured.

## Cost of a second store

1. Sync: who writes to it, from which source of truth, with what lag and what repair procedure.
2. Consistency: reads from the second store can be stale, so say which screens tolerate that.
3. Operations: backup, restore tests, upgrades, access control, monitoring, on-call.
4. Security: a second place where tenant data and personal data live.
5. Cost: a separate bill that grows with the data.
6. Skills: a second query model.

If the sync fails silently, the second store drifts.
Plan a reconciliation job and a way to rebuild it from the source of truth.

## Patterns

| Pattern | Use |
| --- | --- |
| Cache-aside | read the cache, on a miss read the store and fill with an expiry; include the tenant in the key |
| Outbox | write the change and an outbox row in one transaction, a relay publishes to the second store |
| Change data capture | the database log feeds the derived store without application dual writes |
| Rebuildable projection | the derived store can be dropped and rebuilt from the source |

Avoid dual writes from application code with no outbox: one write succeeds and the other fails.

## Example: catalog cache

Fictional: tenant catalogs live in Azure SQL. The storefront reads price by tenant and product.
Options:

1. Azure SQL alone with an indexed lookup.
2. Azure SQL plus an in-memory or Redis cache with a short expiry.
3. Azure SQL plus Cosmos DB as a read model.

Option 2 adds the least: a cache key of `tenantId:productId`, an expiry and invalidation on update.
Option 3 adds a sync path and a second store to back up.
Choose 3 only when read volume, regional distribution or document shape exceeds what 1 or 2 serve, shown by measurement.

## Retention

Set retention per store.
Time-series and search stores usually keep a window and roll old data into cheaper storage.
A derived store must honour deletions made in the source of truth, including personal data erasure requests.
