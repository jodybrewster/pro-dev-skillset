# Workload characterisation and engine selection

Return to [SKILL.md](SKILL.md) for the rules.
[access-patterns.md](access-patterns.md) builds the pattern list.
This file turns the list into a workload profile and then into a defensible engine choice.

## Characterise the workload first

Fill every row or mark it UNSET with the person who can supply it.
Never fill a row from an assumption without labelling it.

| Dimension | Question | Why it decides |
| --- | --- | --- |
| Shape of reads | Point by key, range, ad hoc join, aggregate, traversal, text search, similarity | Selects the model and the indexes |
| Shape of writes | Single row, multi-row transaction, append only, update in place, bulk load | Decides log and lock behaviour |
| Read to write ratio and burstiness | Steady, daily peaks, event spikes | Provisioned or elastic capacity |
| Concurrency | Concurrent writers on the same rows or keys | Hot keys, lock contention, optimistic concurrency |
| Data size and growth | Now, in one year, in three years, retention | Partitioning and tier |
| Item or document size | Typical and largest | Limits per item, page and index size |
| Consistency | What does a stale or lost read cost, which operations need atomicity across entities | Transaction scope, replication mode |
| Latency target | Percentile and where measured | Cache, placement, engine |
| Query variety | Fixed set known in advance or users compose queries | Key-value stores need the first |
| Schema volatility | Stable, evolving, per-tenant custom | Document or JSON columns against migrations |
| Tenancy | Count, size spread, isolation contract | [multi-tenancy.md](multi-tenancy.md) |
| Compliance | Residency, retention, encryption, audit | Region and key choices |
| Operating capacity | Engines the team can run at 3 am | Cost of a new engine |
| Cost model | Provisioned, per-request, licence per core | A per-request model rewards some designs and punishes others |

## Engine comparison

Read as tendencies, not rules.
Limits and prices change: check current documentation.

| Engine | Strong at | Costly or weak at | Pick when |
| --- | --- | --- | --- |
| PostgreSQL | General relational, JSONB, extensions (PostGIS, pgvector, TimescaleDB), strong SQL, rich indexes, RLS | Horizontal write scaling without extra tooling, vacuum care at high churn | Default for a team with no strong reason otherwise |
| SQL Server and Azure SQL | Mature tooling, Query Store, columnstore, tight .NET and Microsoft stack fit, elastic pools | Licence cost on VM, portability | Microsoft-centred organisation, existing licences and skills |
| MySQL and MariaDB | Simple operations, wide hosting, read replicas, common in web stacks | Fewer SQL features and weaker optimizer in some areas, no cross-column statistics | Existing estate or a hosted offer the team knows |
| Oracle | Deep enterprise features, RAC, partitioning, strong concurrency model | Licence cost and lock-in | Existing Oracle estate and its DBA team, or a vendor application that requires it |
| MongoDB | Aggregate-shaped documents, flexible schema, sharding | Cross-document joins, transactions across shards are costly | Reads fetch one aggregate and the shape varies |
| Cosmos DB | Global distribution, per-request pricing, multiple APIs, tunable consistency | RU cost surprises from cross-partition queries, partition key is hard to change | Azure-centred, global, partition key known and even |
| DynamoDB | Predictable single-digit-millisecond key access at scale, serverless | Ad hoc queries, access patterns must be known up front, item size limits | Fixed access patterns, AWS-centred, spiky load |
| Redis and similar | Sub-millisecond reads, data structures, counters, locks, queues | Memory cost, durability limits, not a system of record by default | Cache, session, rate limit, leaderboard |
| Neo4j and graph engines | Variable-depth traversal, pattern matching, path queries | Bulk aggregation, wide scans, operational skill | Relationship questions are the product |
| Time-series (TimescaleDB, InfluxDB, ClickHouse, Data Explorer) | High-rate append, rollups, time-based retention, compression | Updates, many small tenants with random lookups | Measurements and events with time-window queries |
| Search (OpenSearch, Elasticsearch, Azure AI Search) | Relevance, facets, fuzzy text | Not a system of record, eventual consistency | Search is a feature with ranking needs |

## When a graph database is better and when it is not

A graph store earns its place when most of these hold:

- Queries are about paths, neighbourhoods or patterns whose depth is unknown or large (fraud rings, network impact, recommendation by shared connections).
- The relationship types are many and change.
- Traversal cost in the relational store grows with the size of the whole table, not with the size of the neighbourhood and indexing does not fix it in a measurement on realistic data.
- The team can own a second engine and its sync path.

It is not better when:

- The queries are bounded-depth hierarchy or tree queries (recursive CTE with an index on the parent key is enough up to depth that a measurement confirms).
- The workload is mostly aggregation or reporting over entities.
- The relationships are already modelled by foreign keys and joined at a fixed depth of two or three.
- "Connected data" is the justification and no query needs a traversal.

Practical pattern when a graph is justified: keep the relational store as the system of record and project edges into the graph through an outbox or change stream, with a rebuild job.
Treat the graph as a derived index until it has its own backup plan and owner.

## When a document store is better and when it is not

Better when:

- The dominant read fetches or updates one aggregate by key and the aggregate is read together.
- The shape varies by record and the variation is real, not an unmodelled schema.
- Single-document atomicity covers the business invariant.

Not better when:

- The same data is queried from many angles with joins.
- Invariants span aggregates (inventory against orders, ledgers).
- Reporting reads dominate.
- The document grows without bound (embedded arrays that accumulate).
- JSONB in a relational table would serve the flexible fields and keep joins and constraints.

## Decision procedure

1. Write the workload table and the access patterns.
2. List the engines the team already operates.
3. For each pattern, say whether the incumbent serves it, with a named measurement or a labelled assumption.
4. If one incumbent serves all patterns, the answer is to keep it and the report names what would flip that.
5. If a pattern is not served, find the smallest addition: an index, a cache, a materialised view, a read replica, a search index.
6. Only then consider a new primary store and cost its backup, restore, access control, sync and on-call.
7. Write flip criteria as measurable thresholds with owners, UNSET where unknown.

## Failure modes

- Choosing from a benchmark on someone else's workload.
- Picking an engine for the scale the company hopes for rather than the scale measured.
- Polyglot persistence without a source of truth per entity.
- Choosing a horizontally partitioned store without a key design that holds up for the largest tenant.
- Ignoring the cost model: a per-request engine with scan-heavy queries.
- Treating "NoSQL" as a single choice.
