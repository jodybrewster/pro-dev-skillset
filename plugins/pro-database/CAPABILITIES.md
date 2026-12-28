# pro-database capability map

Not loaded by any skill automatically.
This file states what an experienced data architect, database engineer and DBA is responsible for, where this plugin covers it and what is missing.
"Demonstrated" stays "not yet" until a live eval run is recorded.
Static checks and routing do not count.

## Scope

A senior practitioner in this field chooses stores and models data from the workload, keeps queries fast and predictable, changes schemas without outages, keeps data recoverable and available, separates tenants safely and limits and records access.
The plugin drafts and reviews.
It never connects to a database, never runs DDL, never restores or fails over and never states a recovery objective, service level, price or compliance conclusion that the owner has not given.

## Core responsibilities

1. Workload characterisation and engine selection with trade-offs.
2. Data modelling for relational, document, graph, key-value, time-series and search shapes.
3. Multi-tenant data design and operation.
4. Query performance diagnosis, indexing and statistics.
5. Locking, isolation and deadlocks.
6. Safe schema change.
7. Connection management.
8. Capacity, replication, high availability and disaster recovery.
9. Backup and restore with tested recovery.
10. Security: least privilege, encryption and auditing.
11. Monitoring, maintenance, ownership and retention.

## Specialist disciplines

- PostgreSQL, SQL Server and Azure SQL, MySQL and Oracle internals at reference level.
- Document and wide-column stores: MongoDB, Cosmos DB, DynamoDB.
- Graph modelling with Neo4j and when not to use it.
- Redis and cache design.
- Time-series and search stores.

## Advanced workflows

- Reading an analyzed plan from the first wrong estimate upward.
- Diagnosing parameter sniffing and plan regressions through Query Store or plan history.
- Reading a deadlock graph into a lock-order fix.
- Expand, migrate and contract with online index builds and lock timeouts.
- Moving a tenant between isolation levels.
- Timing a restore and a failover against the owner's objectives.

## Supporting tools

Engine-native: `EXPLAIN`, `pg_stat_statements`, `auto_explain`, Query Store, extended events, `DBMS_XPLAN`, performance schema, Cosmos DB query metrics.
Pooling: PgBouncer and hosted poolers.
Online schema change tools for MySQL.
The `database-reviewer` agent gives a fresh-context review.
No upstream registry rows are proposed in this pass.

## Authoritative references

Listed with URLs in each skill's `sources.md`: PostgreSQL, SQL Server, MySQL, Oracle, Cosmos DB, MongoDB, DynamoDB, Redis and Neo4j documentation, plus well-known books on data-intensive design and SQL performance.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Workload characterisation | database-design `workload-and-engine-selection.md`, `access-patterns.md` | shipped | database-design-graph-vs-relational-constraint | not yet |
| Engine selection and trade-offs | database-design `workload-and-engine-selection.md`, `engine-notes.md` | shipped | database-design-graph-vs-relational-constraint | not yet |
| Graph versus relational versus document judgement | database-design `graph-modelling.md`, `document-modelling.md`, `workload-and-engine-selection.md` | shipped | database-design-graph-vs-relational-constraint | not yet |
| Relational modelling | database-design `relational-modelling.md` | shipped | database-design-fires | not yet |
| DynamoDB, Redis, time-series, search design | database-design `key-value-timeseries-and-search.md`, `other-stores.md` | shipped | none | not yet |
| Multi-tenant models and choice | database-design `multi-tenancy.md` | shipped | database-design-fires | not yet |
| RLS, noisy neighbour, tenant moves | database-design `tenant-isolation-in-depth.md` | shipped | database-design-rls-pooler-leak | not yet |
| PostgreSQL EXPLAIN ANALYZE BUFFERS | database-engineering `postgres-explain.md` | shipped | database-engineering-pg-estimate-redherring | not yet |
| SQL Server execution plans, Query Store, sniffing | database-engineering `sqlserver-plans-and-query-store.md` | shipped | database-engineering-sqlserver-sniffing | not yet |
| Cardinality errors and statistics | database-engineering `postgres-explain.md`, `index-judgement.md` | shipped | database-engineering-pg-estimate-redherring | not yet |
| Missing versus harmful indexes | database-engineering `index-judgement.md`, `indexing-and-plans.md` | shipped | database-engineering-sqlserver-sniffing | not yet |
| Oracle and MySQL plan reading | database-engineering `oracle-and-mysql-reference.md` | shipped | none | not yet |
| Locking, isolation, deadlock graphs | database-engineering `locking-and-isolation.md`, `deadlock-graphs.md` | shipped | database-engineering-deadlock-nolock-redherring | not yet |
| Schema migration safety, lock timeouts, online builds | database-engineering `safe-migrations.md`, `migration-locks-by-engine.md` | shipped | database-engineering-fires | not yet |
| Connection pools | database-engineering `connection-pools.md` | shipped | database-design-rls-pooler-leak (partial) | not yet |
| Declining to conclude on thin evidence | database-engineering SKILL.md | shipped | database-engineering-slow-since-tuesday-ask | not yet |
| Handing back non-database problems | database-engineering SKILL.md | shipped | database-engineering-app-time-not-db | not yet |
| Capacity planning | database-operations `capacity-planning.md` | shipped | none | not yet |
| Replication, HA and failover | database-operations `replication-and-ha.md` | shipped | database-operations-fires | not yet |
| Backup, restore and drills | database-operations `backup-and-restore.md`, `failover-and-restore-drills.md` | shipped | database-operations-rpo-unstated-ask | not yet |
| RPO and RTO only as stated by the owner | database-operations SKILL.md, `failover-and-restore-drills.md` | shipped | database-operations-rpo-unstated-ask | not yet |
| Security: least privilege, encryption, audit | database-operations `security-and-auditing.md` | shipped | none | not yet |
| Monitoring and maintenance | database-operations `monitoring-and-maintenance.md` | shipped | none | not yet |
| Ownership, lineage, retention | database-operations `ownership-lineage-retention.md` | shipped | none | not yet |
| Legal retention conclusions | software-counsel | out of scope | database-operations-stays-quiet (partial) | not yet |
| ORM schema syntax | pro-data skills | out of scope | database-engineering-stays-quiet | not yet |
| Whole-system resilience | pro-architecture | out of scope | none | not yet |
| Cosmos DB and MongoDB plan-level tuning | `indexing-and-plans.md` and `engine-specifics.md` hold pointers only | gap | none | not yet |
| Neo4j query tuning beyond PROFILE | none | gap | none | not yet |
| Data migration between engines | none | gap | none | not yet |
| Vendor-specific managed service limits | none by design: check current documentation | gap | none | not yet |

Counts: 25 shipped, 3 out of scope, 4 gap, 0 optional upstream.

## Ranked gaps

1. Cosmos DB and MongoDB tuning reference: needs a worked RU or `explain("executionStats")` fixture per engine and an eval case.
2. Cross-engine data migration (dual write, CDC cutover, validation): needs a reference file and a competing-alternatives case.
3. Live-run evidence: no case has a recorded live run, so every "demonstrated" cell is "not yet".
   Closing it needs the maintainer to approve a paid eval run per plugin.
4. Neo4j and Cypher tuning: a reference with a `PROFILE` fixture.
5. Evals for capacity planning, security and Oracle or MySQL reference files: three cases.
