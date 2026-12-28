# Reading PostgreSQL EXPLAIN ANALYZE with BUFFERS

Return to [SKILL.md](SKILL.md) for the rules.
Read [indexing-and-plans.md](indexing-and-plans.md) first for the general signal table.
This file is the procedure for a real plan.

## Capture it properly

- `EXPLAIN (ANALYZE, BUFFERS, SETTINGS, WAL, VERBOSE) <query>`.
  `ANALYZE` executes the statement, so wrap a write in `BEGIN; ... ROLLBACK;` on a copy.
- Turn on `track_io_timing` for the session if the role may, so `I/O Timings` appear.
  Without them a read-heavy plan cannot be split into disk time and CPU time.
- Use the real parameter values.
  A prepared statement can switch from a custom plan to a generic plan after several executions (`plan_cache_mode`), so a plan captured with literals may not be the plan the application runs.
  `auto_explain` with `log_analyze` and `log_buffers` captures the plan the application really got.
- Run it twice and say which run you read.
  The first run may be cold, with `read` buffers that the second run finds as `hit`.
  A plan that is slow only cold is a cache story, not a plan story.
- Record the version.
  Node names, `Memoize` (14 and later), incremental sort and `EXPLAIN` fields differ by version.

## How to read it

1. Read the bottom line first: `Planning Time`, `Execution Time`, `JIT` and `Trigger` lines.
   Planning time that dominates a fast query points at a generic plan, many partitions or too many joins, not at the data.
   Trigger time points at a foreign key or a trigger function, not at the query shape.
2. Find where the time goes.
   `actual time=first..last` is per loop and in milliseconds.
   Multiply the last value by `loops` to get the node total.
   A node with `loops=480000` and `actual time=0.004` costs about 1.9 s although it looks free.
3. `rows` in the `actual` section is also per loop, an average rounded to an integer.
   Multiply by `loops` before comparing to the estimate of a node that ran once.
4. Compare estimate to actual at every node, working from the leaves up.
   The first node where the estimate is wrong by one order of magnitude or more is usually the root cause.
   Everything above it is the planner reacting to a wrong number.
5. `Buffers: shared hit=H read=R dirtied=D written=W` is cumulative over the node and its children.
   Subtract the children to attribute I/O to one node.
   `temp read` and `temp written` mean a spill.
6. Look for work thrown away: `Rows Removed by Filter`, `Rows Removed by Index Recheck`, `Heap Fetches` on an index-only scan (the visibility map is stale, so run `VACUUM`) and `Sort Method: external merge Disk`.
7. Hash join `Batches: n` above 1 means it spilled.
   A parallel plan with `Workers Launched` lower than `Workers Planned` was starved of workers.

## Estimate errors and what to do about each cause

| Cause | Evidence | Fix | Verify |
| --- | --- | --- | --- |
| Stale statistics | `pg_stat_user_tables.last_autoanalyze` old, large `n_mod_since_analyze` | `ANALYZE table`, then tune autovacuum analyze thresholds for that table | Estimate matches actual after the run |
| Correlated columns | Two filters on one table, estimate is the product of two selectivities, actual is close to the larger one | `CREATE STATISTICS name (dependencies) ON a, b FROM t`, then `ANALYZE` | Estimate moves toward actual and the join strategy changes |
| Many distinct combinations | `GROUP BY a, b` estimate too high or too low | `CREATE STATISTICS (ndistinct)` | Group count estimate |
| Skewed values | A common value misestimated | Raise `default_statistics_target` or `ALTER TABLE ... SET STATISTICS` on the column, then `ANALYZE` | `pg_stats.most_common_vals` holds the value |
| Expression in the predicate | `lower(email)`, `date_trunc(...)` | Expression index (this also collects statistics) or a generated column | Estimate and plan |
| Generic plan on a skewed parameter | Fast with a literal, slow from the application | `plan_cache_mode = force_custom_plan` for that role or query, or rewrite | Plan from `auto_explain` |
| Join estimate on a function or CTE boundary | Estimate of 1 or 1000 as a default | Remove the boundary, `MATERIALIZED` or `NOT MATERIALIZED` on the CTE, extended statistics | Estimate |

A default estimate of `rows=1` at a join or scan with a compound filter is the classic signature of independent-column assumptions.
It makes the planner choose a nested loop, which is then run hundreds of thousands of times.

## Red herrings in a PostgreSQL plan

- A `Seq Scan` on a small table is correct.
  Check `rows` and `Buffers`, not the node name.
  The planner prefers a scan when the table fits in a few pages or the query reads most rows.
- A large `cost` number is not a duration.
  Costs are in planner units.
  Only `actual time` is time.
- A high `Buffers: read` on a first run is a cold cache.
  Re-run before concluding the index is wrong.
- `Execution Time` that is small beside a slow request means the database is not where the time went.
  Look at network, the pool wait and the application.
- A missing index suggestion is not produced by PostgreSQL.
  A suggestion from a tool or an ORM is a hypothesis.
  Test it with a real or hypothetical index (`hypopg` where installed) and compare plans.
- `Rows Removed by Filter` is only waste if an index could have avoided it at acceptable write cost.

## Worked example

Fictional company Larkspur Supply, PostgreSQL 15, the dashboard query "shipped NZ orders in NZD for a tenant, newest ten".
The second run of the statement printed this plan (trimmed).

```
Limit  (cost=2107.55..2107.56 rows=1 width=72) (actual time=2214.88..2214.89 rows=10 loops=1)
  Buffers: shared hit=1493211 read=612
  ->  Sort  (cost=2107.55..2107.56 rows=1 width=72) (actual time=2214.88..2214.88 rows=10 loops=1)
        Sort Key: o.created_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        ->  Nested Loop  (cost=1.15..2107.54 rows=1 width=72) (actual time=0.41..2171.00 rows=483912 loops=1)
              Join Filter: (r.code = o.ship_country)
              Rows Removed by Join Filter: 4839120
              ->  Nested Loop  (cost=1.15..2099.20 rows=1 width=76) (actual time=0.39..1998.40 rows=483912 loops=1)
                    ->  Index Scan using orders_tenant_idx on orders o  (cost=0.57..2090.60 rows=1 width=68) (actual time=0.33..402.10 rows=483912 loops=1)
                          Index Cond: (tenant_id = '6f0c...'::uuid)
                          Filter: ((ship_country = 'NZ') AND (currency = 'NZD'))
                          Rows Removed by Filter: 1203344
                          Buffers: shared hit=311000
                    ->  Index Scan using customers_pkey on customers c  (cost=0.43..8.45 rows=1 width=16) (actual time=0.003..0.003 rows=1 loops=483912)
                          Index Cond: (id = o.customer_id)
                          Buffers: shared hit=1181600 read=612
              ->  Seq Scan on regions r  (cost=0.00..1.12 rows=12 width=4) (actual time=0.002..0.004 rows=10 loops=483912)
Planning Time: 0.61 ms
Execution Time: 2216.40 ms
```

Reading it:

1. The first wrong number is the `orders` index scan, estimated `rows=1`, actual 483912.
   The filter holds two correlated columns: nearly every NZ order is in NZD.
   The planner multiplied two selectivities.
2. Everything above is the consequence: nested loops chosen for one row, then `customers_pkey` probed 483912 times (0.003 ms times 483912 is about 1.4 s) and `regions` scanned 483912 times.
3. The `Seq Scan on regions` is the red herring.
   It has 12 rows and each scan takes 0.004 ms.
   Adding an index to `regions` changes nothing worth having.
4. The cold cache is not the issue: `read=612` against `hit=1493211`.
5. Next actions: `CREATE STATISTICS orders_country_currency (dependencies) ON ship_country, currency FROM orders; ANALYZE orders;` then re-run and check that the estimate rises and the planner picks a hash join.
   If the tenant skew still misleads the planner, an index on `(tenant_id, ship_country, created_at DESC)` serves the dashboard order directly.
   State its write cost.
6. Say what is not known: the real row count of `orders`, the write rate and whether `tenant_id` skew is the same for other tenants.
   Ask for a plan from a small tenant before declaring the fix general.

## What to ask for when the evidence is thin

- A plan without `ANALYZE`: only estimates, so nothing can be said about where time goes.
  Ask for the analyzed plan.
- A plan from a development database: data volume and skew differ.
  Ask for the production-shaped copy or `auto_explain` output.
- "It got slow on Tuesday": ask what changed (deploy, autovacuum, data growth, a `VACUUM FULL`, a version upgrade, new statistics target) and for `pg_stat_statements` rows for the query before and after.
