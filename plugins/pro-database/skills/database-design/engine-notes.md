# Engine notes

What each engine is good and bad at for design decisions.
Limits change with versions and tiers, so every number-like claim says "check current docs" and must be re-read before use.

## SQL Server and Azure SQL

| Aspect | Notes |
| --- | --- |
| Good at | transactional integrity, rich T-SQL, strong tooling, row-level security, temporal tables, columnstore for mixed analytics |
| Weak at | horizontal write scaling (sharding is manual or via elastic database tools), large JSON documents as a primary model |
| Isolation default | read committed locking in SQL Server, read committed snapshot is on by default in Azure SQL Database (check current docs) |
| Design notes | the clustered key is the table's physical order, elastic pools suit many small tenant databases, JSON functions exist but index through computed columns |

## PostgreSQL

| Aspect | Notes |
| --- | --- |
| Good at | standards-rich SQL, JSONB with GIN indexes, recursive CTEs, row-level security, extensions (pgvector, PostGIS, TimescaleDB), partitioning |
| Weak at | multi-writer horizontal scaling without an extension or a managed distributed offering, very high connection counts without a pooler |
| Isolation default | read committed, with repeatable read and serializable available |
| Design notes | MVCC leaves dead rows that vacuum must clean, so update-heavy tables need attention, which belongs to `database-engineering` |

## MySQL

| Aspect | Notes |
| --- | --- |
| Good at | simple read-heavy web workloads, wide hosting support, mature replication |
| Weak at | complex analytical SQL compared with PostgreSQL, fewer constraint and index types, some features differ by engine and version |
| Isolation default | repeatable read with InnoDB, gap locks can surprise, check current docs |
| Design notes | InnoDB clusters rows by primary key, so a short ordered key helps, JSON column with generated-column indexes |

## Cosmos DB (NoSQL API)

| Aspect | Notes |
| --- | --- |
| Good at | key-based reads at low latency, elastic throughput, multi-region distribution, five consistency levels, change feed |
| Weak at | ad hoc joins, cross-partition queries at scale, cost surprises from poor keys or large documents |
| Consistency default | session on a new account (check current docs) |
| Design notes | partition key is chosen at container creation and is hard to change, transactions are per logical partition, model for the request unit cost of each access pattern, per-item and per-partition size limits apply (check current docs) |

## MongoDB

| Aspect | Notes |
| --- | --- |
| Good at | flexible documents, rich secondary indexes, aggregation pipeline, replica sets, sharding for scale-out |
| Weak at | many-to-many relational integrity, joins across large collections, unbounded arrays |
| Isolation default | single-document atomicity, multi-document transactions are available at a cost, read and write concerns are set per operation (check current docs) |
| Design notes | document size limit applies, a shard key is hard to change though resharding exists in recent versions (check current docs), schema validation is optional and worth enabling |

## Neo4j

| Aspect | Notes |
| --- | --- |
| Good at | variable-depth traversals, path queries, pattern matching, relationship-centric data |
| Weak at | bulk aggregations over all nodes, simple tabular reporting, horizontal write scaling in some editions (check current docs) |
| Isolation default | ACID transactions, read committed |
| Design notes | enforce uniqueness with constraints, index start-node properties, watch super nodes, treat it as derived from a system of record unless it truly owns the relationships |

## Choosing between them

| Need | First candidate |
| --- | --- |
| Transactional core, varied queries | PostgreSQL or SQL Server |
| Global low-latency key reads at elastic scale | Cosmos DB |
| Flexible documents with rich queries | MongoDB, or PostgreSQL JSONB if relational data is nearby |
| Path and pattern queries as the product | Neo4j |
| Already run one of these well | stay, unless an access pattern forces a change |
