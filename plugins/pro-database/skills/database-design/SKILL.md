---
name: database-design
description: Use to choose a database and model its data from access patterns - "which database", "data model", "schema design", "partition key", "hot partition", "document vs relational", "should we use a graph database", "Neo4j or PostgreSQL for hierarchy queries", "multi-tenant database", "Cosmos DB modelling", "MongoDB schema", "shard key", "tenant isolation", "do we need a second data store" - covering relational, document, graph, key-value, search, vector, time-series and analytical stores on SQL Server, Azure SQL, PostgreSQL, MySQL, Cosmos DB, MongoDB and Neo4j. Always includes the keep-one-store option. Not for query tuning, indexes, migrations or locking (database-engineering), backups, restore or failover (database-operations), Prisma or Drizzle schema syntax (pro-data ORM skills) or general system design (pro-architecture).
---

# Database design

## Overview

Database design picks the store and shapes the data for the work the system actually does.
It starts from access patterns, not from a favourite engine.
It fixes the decisions that are expensive to reverse: the model, the keys, the partitioning, the consistency level, tenant isolation and which service owns which store.
Every claim traces to a file path, a document the person named or a labelled assumption.

## When to use

- A new service needs a store or an existing store is being replaced.
- Someone proposes adding a second database (graph, document, search, vector, cache).
- A partition key, shard key or tenant model is being chosen or has failed under load.
- A schema is being designed and the access patterns are not yet written down.

## When to stay quiet

A slow query, a missing index, a migration plan or a lock wait is `database-engineering`.
Backups, restore tests, failover and capacity runbooks are `database-operations`.
Prisma or Drizzle schema syntax belongs to the ORM skills in `pro-data`.
System boundaries and integration contracts are `solution-architecture` in `pro-architecture`.
A one-column addition to an existing table needs none of this: say so in one line and stop.

## Evidence collection

1. Restate the data problem in one sentence.
2. Read what exists: schemas, migrations, ORM models, query logs or slow-query reports, infrastructure files and any metrics the person supplied.
   Read only what the person points at or the repository clearly owns.
3. Ask at most four questions, only for things files cannot answer: the dominant reads and writes, the growth and retention horizon, the tenant count and size spread and what a wrong or stale read costs.
4. Build the access-pattern list ([access-patterns.md](access-patterns.md)).
   Mark every missing frequency or latency target UNSET.
   Never invent a benchmark, a throughput figure or a price; capacity numbers are labelled assumptions with who can confirm them.
5. Note the engines the team already runs and can operate.

## Decision criteria

- Access patterns decide the model.
  Many ad hoc joins and strong integrity point to relational ([relational-modelling.md](relational-modelling.md)).
  Reads that fetch one aggregate by key point to document ([document-modelling.md](document-modelling.md)).
  Questions about paths and relationships of unknown depth point to graph ([graph-modelling.md](graph-modelling.md)).
  The remaining shapes are in [other-stores.md](other-stores.md) and the design of DynamoDB, Redis, time-series and search stores is in [key-value-timeseries-and-search.md](key-value-timeseries-and-search.md).
- Characterise the workload and compare engines with [workload-and-engine-selection.md](workload-and-engine-selection.md) before recommending one.
- Prefer the store the team already operates.
  A second store adds a sync path, a second backup plan, a second access model and a consistency gap.
  It must earn that cost with a named access pattern the first store cannot serve at the stated need.
- A partition or shard key needs high cardinality, even write distribution and presence in the dominant queries.
  A key with a handful of values or one dominant value fails all three.
- Choose the weakest consistency and transaction scope the business tolerates, per access pattern.
- One owner service per store.
  Other services read through its API or its published events, not its tables.
- Pick the tenant isolation level from the largest tenant and the strictest contract ([multi-tenancy.md](multi-tenancy.md)).
  Row-level security, noisy-neighbour control and tenant moves are in [tenant-isolation-in-depth.md](tenant-isolation-in-depth.md).
- Prefer schemas that evolve by adding: nullable columns, optional fields, versioned documents.
- Engine strengths and limits are in [engine-notes.md](engine-notes.md); numeric limits there say "check current docs" and must be re-read before use.

## Worked example

Fictional company Larkspur Supply runs a multi-tenant order service.
The infrastructure file defines a Cosmos DB (NoSQL API) container holding order status documents, partitioned on `/status` with values pending, paid and shipped, at a provisioned 10000 RU/s.
Most traffic is on pending, so one logical partition takes the writes.
A single logical partition has a storage and throughput ceiling, so the other two partitions idle while that one throttles (check current docs for the limits).

Access patterns, from the code and the design the person named:

| Pattern | Kind | Frequency | Latency need |
| --- | --- | --- | --- |
| Get an order by id within a tenant | read | high, UNSET | low, UNSET |
| List a tenant's orders, newest first | read | medium, UNSET | relaxed |
| List a tenant's orders by status | read | medium, UNSET | relaxed |
| Create an order and move it through pending, paid and shipped | write | bursty, UNSET | relaxed |

Every pattern carries the tenant.
The first and last also carry the order id.
Recommendation: partition on `/tenantId`, or on the hierarchical key `/tenantId` then `/orderId` if one tenant can outgrow a logical partition.
The first path spreads writes across tenants and keeps both list queries inside one partition.
The second path splits a large tenant across partitions and keeps the get-by-id point read cheap because both values are in the request.
`status` stays a plain property, filtered inside the partition, so the by-status list is an in-partition query.
Verify with a load test shaped like the access table and watch normalised RU consumption per partition range.
Assumption to confirm: tenant sizes are skewed, so the largest tenant may need the second level.

Separate decision, the catalog cache: Azure SQL alone, or Azure SQL plus Cosmos DB?
The catalog already lives in Azure SQL.
The cache serves price and description lookups by tenant and product plus a list of a tenant's recently changed entries.
An indexed table in Azure SQL or an in-process cache in front of it may meet the latency need at lower operating cost.
Adding Cosmos DB earns its place only if the measured read rate or the regional distribution requirement exceeds what Azure SQL plus a cache serves.
Recommended default: keep Azure SQL alone and add a cache in front, until a measurement on the person's own workload says otherwise.
Flip criteria: sustained read volume that needs more replicas than the SQL tier can justify, multi-region low-latency reads, or a document shape that no longer fits the relational schema.

## Difficult case

A team wants Neo4j for an org hierarchy of employees and managers, with queries like "everyone under this manager, up to three levels".
The data is already in PostgreSQL.
A recursive CTE answers the query, an index on `manager_id` keeps each step cheap and the team has no graph skills.
Keep PostgreSQL ([graph-modelling.md](graph-modelling.md) has the query).
Criteria that flip it: variable-depth path queries across many relationship types, shortest-path or pattern matching as a core feature or a measured recursive query that cannot meet its latency target after indexing.
The same test applies to a second document store: a JSONB column on the existing relational table often serves the flexible-attribute need without one.

## Failure modes to avoid

- Choosing the engine before writing the access patterns.
- A partition key with few values or one hot value, such as status, country or date-only on a write-heavy stream.
- Adding a graph, search or document store for a need the current store already serves.
- Two stores that both claim to own an entity.
- Embedding data that grows without bound, or referencing data that is always read together.
- Tenant id missing from keys, indexes or cache keys.
- Inventing throughput, latency or cost figures to fill a table.
- Designing every layer when the task needed one decision.

## Verification

- Every access pattern has a row with frequency and latency, or UNSET.
- The recommendation names the pattern that justifies each store.
- The keep-one-store option is in the comparison with its real cost.
- Each partition or shard key is checked for cardinality, write spread and query presence.
- Each entity has one owning service.
- Every number is cited to a file or labelled an assumption.
- The flip criteria are written down.

## Output

Produce only what the task needs: access-pattern table, options table with the keep-one-store row, recommended model with keys and consistency, tenant isolation choice, evolution and retention notes, flip criteria.
Record costly decisions with `/pro-ai-sdlc:adr` (or `/pro-ai-sdlc-egm:adr`) when one of those is installed, otherwise as a decision section in the output.
Hand index, query and migration work to `database-engineering` and recovery work to `database-operations`.
Send system-wide questions to `solution-architecture` and `technical-architecture`.
