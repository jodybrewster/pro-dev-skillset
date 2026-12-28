# Missing indexes, harmful indexes and statistics

Return to [SKILL.md](SKILL.md) for the rules.
[indexing-and-plans.md](indexing-and-plans.md) covers how to choose one index.
This file covers how to judge the indexes a database already has and the suggestions it makes.

## Missing index evidence and its limits

| Source | What it tells you | What it cannot tell you |
| --- | --- | --- |
| SQL Server missing index DMVs and plan hints | A compile wanted an index for a predicate | Existing overlap, key order beyond equality and inequality groups, write cost, whether the compiled parameters were typical |
| `pg_stat_statements` plus plans | Which statements cost most in total | Which index would help, until you test |
| `pg_stat_user_tables` `seq_scan` against `idx_scan` | Tables read mostly by scan | Whether the scan is right |
| Oracle SQL Access Advisor, MySQL `sys` schema views, Cosmos DB indexing policy metrics | A hint | The same limits as above |
| ORM or tool suggestions | A hypothesis | Everything else |

Procedure before creating an index:

1. Name the query, its frequency and its latency target.
   A suggestion for a statement run twice a day needs a stronger case than one run a thousand times a minute.
2. Check the existing indexes for a left prefix that already serves the filter.
   Extending an index is cheaper than adding a near-duplicate.
3. Test it.
   PostgreSQL: build on a copy, or use `hypopg` for a hypothetical index and compare plans.
   SQL Server: build on a copy and compare plans and logical reads.
   MySQL 8 and Oracle: an invisible index can be built and made visible to one session.
4. Measure the write cost: insert and update throughput on the table with and without it, index size and the effect on vacuum or log volume.
5. Confirm it holds up at the other parameter values (skew) and on the other tenants.

## Harmful indexes

An index is harmful when its cost exceeds its benefit.
Find them with evidence over a full business cycle, including month-end jobs.
Usage counters are per node and per reset.
A read replica's reads do not show on the primary so check every node that serves reads.
PostgreSQL statistics survive a clean restart and reset after a crash or recovery or when someone runs `pg_stat_reset`.
SQL Server `sys.dm_db_index_usage_stats` resets at every instance restart.

| Kind | Evidence | Action |
| --- | --- | --- |
| Unused | Zero scans in `pg_stat_user_indexes` (on every node that serves reads) or `sys.dm_db_index_usage_stats` with non-zero writes | Make invisible or disable first where the engine allows, drop after a soak, keep the create script |
| Duplicate or left-prefix | One index's key list is a prefix of another with the same include and filter | Drop the shorter unless it enforces uniqueness |
| Wide and rarely useful | Many included columns, large size, small read benefit | Narrow it |
| Blocks cheap updates | PostgreSQL: an index on a frequently updated column prevents heap-only tuple (HOT) updates | Move the volatile column out of the index, lower `fillfactor` on the table |
| Bloated | Index size far above the live data, high dead tuples | `REINDEX CONCURRENTLY` (PostgreSQL 12 and later), rebuild online on SQL Server |
| Invalid | PostgreSQL `indisvalid = false` after a failed concurrent build | Drop and rebuild |
| Unique key without the tenant column | Cross-tenant collision or a leak through error messages | Add tenant to the key |
| Fragmented | SQL Server fragmentation metrics | Rebuilding on a schedule is often wasted work on SSDs and with good statistics: justify with a measured benefit |

Never drop an index that enforces a constraint or backs a foreign key without checking the child lookups and the delete path on the parent.

## Index choices that depend on the engine

- PostgreSQL: B-tree for equality and range, GIN for JSONB containment, arrays and full text, GiST for ranges and geometry, BRIN for append-ordered huge tables, hash rarely.
  Partial and expression indexes are first class.
  Index-only scans need an up-to-date visibility map.
- SQL Server: clustered key decides the row order and is copied into every nonclustered index.
  Columnstore serves scans and aggregation.
  Filtered indexes need the query predicate to be compatible and parameterised predicates can block them.
- MySQL InnoDB: the primary key is the clustered index and is copied into every secondary index, so a wide or random key (a random UUID) inflates and fragments all of them.
  Functional indexes exist on 8.0.13 and later.
- Oracle: B-tree, bitmap (read-mostly warehouse data only), function-based and reverse-key.
  Index compression and invisible indexes exist.
- MongoDB: compound index order follows equality, sort, range (ESR).
  `explain("executionStats")` ratio of keys or documents examined to returned shows a mismatch.
- Cosmos DB: the indexing policy indexes every path by default.
  Excluding paths that are never filtered cuts write RU cost.
  Composite indexes are needed for multi-property `ORDER BY`.
- DynamoDB: the table key and secondary indexes are the only access paths.
  Each index is a copy with its own write cost.

## Statistics

Statistics are the optimizer's only view of the data.
A wrong estimate has the same effect as a wrong index.

- Check age and sample first: `pg_stat_user_tables` and `pg_stats` on PostgreSQL, `sys.dm_db_stats_properties` on SQL Server, `information_schema.column_statistics` and `ANALYZE TABLE ... UPDATE HISTOGRAM` on MySQL 8, `DBA_TAB_STATISTICS` and histograms on Oracle.
- Update before redesigning.
  Then re-read the plan.
  If the estimate is still wrong the cause is structural: correlation, skew beyond the histogram, an expression, a stale generic plan.
- Extended or multi-column statistics address correlation (PostgreSQL `CREATE STATISTICS`, Oracle extended statistics and column groups, SQL Server multi-column statistics).
  MySQL has none, so use a composite index or a rewrite.
- Tenant skew: one big tenant among thousands makes per-column statistics describe nobody.
  Plans for the big tenant differ from plans for the small ones.
  Consider per-tenant partitioning, parameter-sensitive handling or a partial index for the heavy tenant.

## Failure modes

- Creating the index a DMV or a tool suggests without reading the plan.
- Adding a composite index that duplicates the left prefix of an existing one.
- Dropping an "unused" index a week after a restart and then failing the quarterly report.
- Rebuilding every index weekly out of habit.
- Reading a scan as a defect when the query needs most of the table.
- Believing the optimizer is wrong when the statistics are stale.
