# Data and storage selection

Facts are as documented on 2026-12-28.
Verify tier features, limits and regional availability before relying on them.
Schema design, indexing and query modelling belong to `pro-database`.

## Choose per entity

- Azure SQL Database or Managed Instance: relational data with transactions and reporting joins, strong tooling, .NET fit.
  Redundancy options include zone-redundant configuration, geo-replication and failover groups, depending on service tier.
- Azure Database for PostgreSQL Flexible Server: relational with PostgreSQL extensions or an existing PostgreSQL codebase.
  Zone-redundant high availability and read replicas exist; check per region.
- Cosmos DB: low-latency key or document access at scale, a partition key you can name and multi-region writes only when the conflict model is understood.
  Cost is driven by provisioned or consumed request units and partition design.
  A cache of catalog data fits when the source of truth lives elsewhere.
- Blob Storage: objects, files, backups and exports.
  Pick redundancy (LRS, ZRS, GRS, GZRS) from the loss the business accepts; GRS replication is asynchronous, so a regional failover can lose recent writes.
- Cache for Redis (or its current successor offering): read-through cache and ephemeral state.
  Never the only copy of data.

## Rules

1. One system of record per entity.
2. A cache or read model names its source and its staleness bound.
3. Do not pick Cosmos DB for relational reporting or SQL for an unbounded key-value workload because the team likes it.
4. Check the partition key against the biggest tenant, not the average.
5. Backup is not replication: state the restore point and test a restore.
6. Residency: confirm the account, backups and replicas stay inside permitted regions.

## Options table columns

Entity, access pattern, consistency need, volume estimate, candidate services, redundancy tier, restore point, cost estimate with assumptions.
