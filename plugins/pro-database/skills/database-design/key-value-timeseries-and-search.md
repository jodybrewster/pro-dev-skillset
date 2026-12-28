# DynamoDB, Redis, time-series and search stores

Return to [SKILL.md](SKILL.md) for the rules.
[other-stores.md](other-stores.md) says when each earns its place.
This file says how to design with each once chosen.
Limits and prices change: check current documentation.

## DynamoDB

- The model starts from access patterns, listed before the table.
  Each pattern maps to a key condition on the table or an index.
- Partition key: high cardinality, even access.
  Sort key: gives ordering and range queries inside one partition key.
- Single-table design stores several entity types under shared keys so one query returns a whole aggregate (customer plus orders).
  It makes ad hoc questions harder.
  Use separate tables when access patterns are few and unrelated, or when the team cannot yet name the patterns.
- Global secondary indexes are copies with their own write cost and eventual consistency.
  A sparse index (only items with the attribute) serves "all items in state X" cheaply.
- Hot partitions: a key that takes a large share of traffic throttles even when the table has spare capacity overall.
  Spread with a computed suffix (write sharding) at the price of fan-out reads.
- Item size has a hard limit and large items cost more capacity: store large blobs elsewhere and keep a pointer.
- Transactions exist across items with higher cost and limits on item count: check current documentation.
- Capacity modes: on-demand for unknown or spiky load, provisioned with auto scaling for steady load.
  The cost model flips with the load profile, so compare using measured request counts.
- Scans are for exports and small tables.
  A design that needs scans for user queries has the wrong keys.
- TTL deletes expired items eventually, not at an exact time.
- Streams drive projections into search or analytics.

## Redis and similar caches

- Decide the role first: cache (loss is acceptable), derived store (rebuildable), system of record (rare, needs persistence design).
- Persistence: RDB snapshots lose data since the last snapshot, AOF with fsync policy trades throughput for durability.
  Replication is asynchronous, so a failover can lose acknowledged writes.
- Eviction policy decides what happens at the memory limit: `noeviction` fails writes, `allkeys-lru` suits a pure cache, `volatile-*` only evicts keys with a TTL.
  A cache with no TTL and `noeviction` is a future outage.
- Cache-aside needs a stampede control: request coalescing, a short lock per key, jittered TTLs or serving stale while refreshing.
- Invalidation is the hard part: choose TTL only, event-driven delete or versioned keys and state the stale window the product accepts.
- Big keys and hot keys: a single key with a huge value or very high rate is a single-threaded bottleneck and in a cluster pins one slot.
  Split or replicate hot keys.
- Cluster mode partitions by hash slot: multi-key operations need keys in one slot (hash tags), which also concentrates load.
- Tenant id belongs in the key.

## Time-series

- Characterise: ingest rate, number of distinct series (cardinality), query windows, retention, downsampling needs and late data.
- Partition by time so retention is dropping a partition rather than a mass delete.
  In PostgreSQL use native partitioning or TimescaleDB hypertables (chunks); in SQL Server use partition switching.
- Cardinality is the usual failure: a tag with unbounded values (user id, request id) multiplies series and memory in tag-indexed engines.
  Keep high-cardinality values as fields, not tags and bound them.
- Compression (columnar or segment-based) and continuous aggregates or rollup tables serve long windows.
  Raw data keeps a shorter retention than rollups.
- Out-of-order writes: decide how late is accepted and what recomputes.
- Index choice: a B-tree on `(series_id, time DESC)` for per-series reads, BRIN on time for huge append-only tables when ordering is correlated with the physical layout.
- Use a columnar analytical store (ClickHouse, Data Explorer) when queries scan many series over long windows and updates are rare.

## Search

- Search is a derived index.
  The system of record is the primary store and the search index can be rebuilt from it.
- Sync through an outbox or change stream, not dual writes.
  Include a reindex job and an alias swap so a mapping change needs no downtime.
- Refresh interval means search is near real time at best: screens that must show a write at once read from the primary.
- Mapping explosion: dynamic mapping on arbitrary user keys creates thousands of fields.
  Fix the mapping or use a flattened type.
- Shard count is hard to change later: size from data volume and query load measured, not guessed.
- Tenant filtering: a filter on every query, or an index or alias per tenant (with the shard-per-index overhead).
  Authorisation filters belong in the query the server builds, not the client.
- Vector search: embeddings and index type (HNSW, IVF) trade recall for latency and memory.
  Keep a metadata filter for tenant and track which model version produced the vectors, since a model change requires re-embedding.

## Failure modes

- A DynamoDB table designed before the access patterns are known.
- A Redis instance serving as the only copy of data with no persistence plan.
- Unbounded tag cardinality in a time-series engine.
- A search index with no rebuild path.
- Dual writes to the primary store and a second store with no reconciliation.
