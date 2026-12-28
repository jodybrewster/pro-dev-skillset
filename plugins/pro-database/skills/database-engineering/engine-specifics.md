# Engine specifics

Return to [SKILL.md](SKILL.md) for the rules.
Every limit, default and online-DDL rule below depends on the version or tier.
Check current documentation before relying on any of it.

## SQL Server and Azure SQL

- Plans: actual execution plan for run-time numbers, Query Store for plan history and forced plans.
  Query Store is on by default in Azure SQL Database: check current documentation for the engine in use.
- Isolation: `READ_COMMITTED_SNAPSHOT` removes reader-writer blocking at the cost of tempdb or version store use.
- Indexes: clustered key choice affects every nonclustered index.
  Narrow, ever-increasing keys fragment less.
  Included columns and filtered indexes are available.
- Online index operations depend on edition or tier.
  Resumable operations exist on recent versions: check current documentation.
- Parameter sensitivity: one cached plan for many parameter values can be slow for some.
  Query Store hints and plan comparison help.
- Deadlocks: system health extended events hold the deadlock graph.
- Pooling: ADO.NET pools per connection string.
  Azure SQL redirects or proxies connections depending on policy and transient errors need retry logic.

## PostgreSQL

- Plans: `EXPLAIN (ANALYZE, BUFFERS)`, with `auto_explain` for slow statements and `pg_stat_statements` for the worst queries over time.
- MVCC: updates create new row versions.
  Autovacuum cleans dead rows and long transactions block it.
- Indexes: B-tree by default, GIN for arrays, JSONB and full text, GiST and BRIN for specific shapes.
  `CREATE INDEX CONCURRENTLY` cannot run in a transaction block and can leave an invalid index on failure.
- DDL: most `ALTER TABLE` forms need a strong lock for a short time.
  Queueing behind a long transaction is the real risk, so use `lock_timeout`.
- Pooling: PgBouncer or a hosted pooler, with the transaction-mode caveats in [connection-pools.md](connection-pools.md).

## MySQL

- Plans: `EXPLAIN ANALYZE` on a version that supports it.
- InnoDB repeatable read with gap locks can cause surprising blocking and deadlocks.
- Online DDL varies by operation and version.
  Check the `ALGORITHM` and `LOCK` clauses and the documentation for the operation.
  Tools for online schema change exist for operations that are not online natively.
- The clustered primary key is part of every secondary index, so keep it narrow.

## Cosmos DB

- Cost is in request units.
  Read the request charge and the query metrics on every query under review.
- The partition key decides cost, scale and which queries are cheap.
  A query without the partition key fans out across partitions.
  Modelling and partition key choice belong to `database-design`.
- Indexing policy is on by default for all paths.
  Excluding paths you never filter on lowers write cost and composite indexes serve multi-property sorts and filters.
  Check current documentation for policy syntax.
- A 429 means throttling.
  Honour the retry-after the SDK returns and look for a hot partition before raising throughput.
- Transactions are scoped to one logical partition.
- Point reads by id and partition key are the cheapest read.
- Use the change feed for derived views and projections.

## MongoDB

- Plans: `explain("executionStats")`.
  Compare `totalKeysExamined` and `totalDocsExamined` to `nReturned`.
- Compound index order follows the equality, sort, range guideline.
- Multi-document transactions exist but cost more than single-document atomic updates, so model for single-document writes where you can.
- Index builds on current versions are designed to limit blocking: check current documentation for your version.
- A shard key cannot be changed freely, so treat it as a design decision with `database-design`.

## Neo4j

- Plans: `EXPLAIN` for the plan and `PROFILE` for run-time db hits.
- Create indexes or constraints for labels and properties used to find start nodes.
  An unindexed start lookup scans all nodes of a label.
- Unbounded variable-length paths can explode.
  Bound the depth and filter early.
- Writes take locks on nodes and relationships and many writes to a dense node contend.
  Check current documentation for supernode handling.
- Constraints and index creation are online but may take time on large graphs.
