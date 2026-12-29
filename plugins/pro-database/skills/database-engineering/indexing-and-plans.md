# Indexing and reading query plans

Return to [SKILL.md](SKILL.md) for the rules.

## Choosing an index

Start from the query, not the table.
List the filter columns, the join columns, the sort and the columns returned.

- Composite order: equality columns first, then the range or sort column.
  A column after a range predicate usually cannot narrow the seek.
- Selectivity matters less than shape.
  A low-selectivity column can lead when every query filters on it and it is followed by a selective one.
- Covering: add the returned columns as included columns (`INCLUDE` on PostgreSQL 11 and later and on SQL Server) so the query never visits the table.
  Each included column makes the index larger and every write slower.
- Partial or filtered: index only the rows a query reads, such as `WHERE status = 'open'`.
  The query predicate must imply the index predicate or the planner will not use it.
  Parameterised queries can defeat filtered indexes on SQL Server, so test with the real parameters.
- Unique indexes double as constraints.
  In a multi-tenant table the tenant column belongs in the unique key.
- Expression indexes serve queries that apply the same function to the column.
  A function on the column in the query otherwise blocks index use.

## Write cost

Every index is maintained on every insert, on every delete and on updates to its columns.
Before adding one, state the table write rate (UNSET if unknown) and the read it serves.
Look for the opposite problem too: an unused index costs writes and storage for nothing.
Use the engine's usage statistics (`pg_stat_user_indexes`, `sys.dm_db_index_usage_stats`) over a full business cycle and after restarts, since some counters reset.
A duplicate or left-prefix index of another is a removal candidate.

## Reading a plan

Read from the most expensive node down, comparing estimated rows to actual rows at each node.
A large gap between the two is the commonest root cause: stale statistics, correlated columns or a parameter that changes the best plan.

| Signal | Likely cause | First check |
| --- | --- | --- |
| Sequential or table scan on a large table | No usable index, function on column, type mismatch | Predicate form, implicit conversion |
| Index scan returning most rows | Index not selective for this value | Whether a scan is the right plan |
| Estimate far below actual | Stale or missing statistics, correlation | Update statistics, extended statistics |
| Nested loop with many inner executions | Underestimated outer rows | Estimate error on the outer node |
| Sort or hash spilling to disk | Memory grant or work memory too low, missing sorted index | Spill indicators in the plan |
| Key or heap lookup per row | Index not covering | Included columns |
| Same query fast then slow | Parameter-sensitive plan | Plan per parameter value, Query Store |

## Per engine

- PostgreSQL: run `EXPLAIN (ANALYZE, BUFFERS)` on a copy, because ANALYZE executes the statement.
  Wrap a write in a transaction you roll back.
  Read shared hit versus read buffers for cache behaviour and `Rows Removed by Filter` for wasted work.
- SQL Server and Azure SQL: capture the actual execution plan and compare estimated to actual rows.
  Use Query Store to compare plans over time and to find regressions after a deploy.
  Watch for implicit conversions and for key lookups.
- MySQL: `EXPLAIN ANALYZE` on a supported version gives run-time numbers.
  Plain `EXPLAIN` gives estimates only.
- Cosmos DB: read the query metrics and the request charge in RUs for the query.
  A cross-partition query fans out and its charge grows with the partitions touched.
  See [engine-specifics.md](engine-specifics.md).
- MongoDB: `explain("executionStats")` shows keys examined against documents returned.
  A high ratio means the index does not match the query.
- Neo4j: `PROFILE` shows rows and db hits per operator.
  Look for an all-nodes scan where a label and property index should apply.

## Checks that can fail

- The plan after the change uses the new index and the run-time numbers drop on production-shaped data.
- A write benchmark on the table shows the cost of the new index within what the team accepts.
- A regression test or query budget fails if the query reverts to a scan.

## N+1

The database side of an N+1 is the plan and the index behind each query it sends.
Check that the repeated lookup by key uses an index and that the batched form (`WHERE parent_id IN (...)` or a join) has a plan that does not scan.
A per-request statement count and the loop that issues the statements are application persistence.
Hand finding the pattern in ORM query logs, eager loading, batching and dataloader to the pro-data skills by name.
