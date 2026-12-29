---
name: database-engineering
description: Use for implementation-level database work - "add an index", "why is this query slow", "read this query plan", "EXPLAIN ANALYZE", "execution plan", "deadlock", "lock escalation", "isolation level", "snapshot isolation", "connection pool", "PgBouncer", "the plan and index for a query an N+1 produces", "add a NOT NULL column", "safe migration", "backfill", "CREATE INDEX CONCURRENTLY", "rename a column without downtime", "migration rollback", "RU charge" - on SQL Server, Azure SQL, PostgreSQL, MySQL, Cosmos DB, MongoDB and Neo4j. Drafts changes for review and never runs DDL against a real database. Not for choosing a database, data models or partition keys (database-design), not for backups, restore, failover or monitoring (database-operations), not for Prisma or Drizzle schema syntax or ORM-level N+1 such as lazy loading, eager loading and dataloader batching (the pro-data ORM skills) and not for system-wide design (pro-architecture).
---

# Database engineering

## Overview

This skill handles the implementation layer of a database: the index, the plan, the lock, the pool and the migration.
The output is a change a team can review and ship: a draft migration or index, the evidence that it helps and a plan to undo it.
It never connects to a database and never runs a migration or DDL.
It drafts files and commands for a person to run.

## When to use

- A query is slow and the cause is unknown.
- A migration touches a table that serves live traffic.
- A deadlock, a timeout or a pool exhaustion shows up in logs.
- A change adds, drops or reorders an index.
- A code path issues one query per row.
- Someone asks whether a change can ship without downtime.

## When to stay quiet

- The question is which database to choose or how to model the data.
  Use `database-design`.
- The question is about backups, restore, failover, monitoring or retention.
  Use `database-operations`.
- The task is Prisma or Drizzle schema syntax, relations or client calls.
  Use the pro-data skills by name and come back only for the migration risk.
- The task is an ORM-level N+1: finding it in ORM query logs, eager loading, batching or selecting fewer columns.
  That is application persistence and belongs to pro-data.
  Come back here for the plan and the index of the queries it produces.
- The request is a plain query with no performance or safety question, a UI change or a regex.
- The request is general system design.
  Use pro-architecture.

## Evidence collection

Do not tune from names.
Collect these before changing anything and record each with its file and line or its source.

- Engine and version.
  Behaviour of online DDL, lock levels and plan output differs between versions, so check current documentation for the version in use.
- The exact query text and its parameter values, not the ORM call.
- The actual plan with run-time numbers: `EXPLAIN (ANALYZE, BUFFERS)` on PostgreSQL, the actual execution plan or Query Store on SQL Server, `EXPLAIN ANALYZE` on MySQL, query metrics and the request charge on Cosmos DB, `explain("executionStats")` on MongoDB.
- Table size, row count, index list and write rate.
  When the person has not given them, mark them UNSET and say what to measure.
- How the code and the migration are deployed and in what order.
- The connection settings: pool size, timeouts, instance count and the server connection limit.

When the evidence cannot support a conclusion (an estimated plan, a plan for the fast case only, "slow since Tuesday" with no measurements), say what it cannot show, name the conclusion you will not draw and ask for the specific missing artefact.
A red herring in a plan (a scan on a tiny table, a missing index hint, a cold first run) is named and set aside with the evidence for doing so.
A problem whose time is not spent in the database (an application trace with a few milliseconds of query time) is handed back without a database change.

Never invent row counts, latencies or limits.
Where a limit matters, say "check current documentation" and cite the engine.

## Decision criteria

| Question | Decide | Depth |
| --- | --- | --- |
| Which index | Column order, covering, partial or filtered, write cost | [indexing-and-plans.md](indexing-and-plans.md) |
| Why slow | Read the plan: scan, estimate error, sort spill, key lookup | [indexing-and-plans.md](indexing-and-plans.md) |
| Locks and deadlocks | Isolation level, transaction length, lock order | [locking-and-isolation.md](locking-and-isolation.md) |
| Connections | Pool size, pooler mode, serverless callers | [connection-pools.md](connection-pools.md) |
| Schema change | Expand, migrate, contract, online options, backfill | [safe-migrations.md](safe-migrations.md) |
| Engine behaviour | What differs per engine | [engine-specifics.md](engine-specifics.md) |
| PostgreSQL plan in hand | Read EXPLAIN ANALYZE BUFFERS, estimate errors, red herrings | [postgres-explain.md](postgres-explain.md) |
| SQL Server plan or regression | Showplan, parameter sniffing, Query Store, statistics | [sqlserver-plans-and-query-store.md](sqlserver-plans-and-query-store.md) |
| Index suggestion or index audit | Missing versus harmful indexes, statistics | [index-judgement.md](index-judgement.md) |
| Deadlock graph or long block | Read the cycle, pick the fix class | [deadlock-graphs.md](deadlock-graphs.md) |
| DDL on a live table | Lock behaviour and online options per engine | [migration-locks-by-engine.md](migration-locks-by-engine.md) |
| Oracle or MySQL | Plans with run-time numbers, plan stability, online change | [oracle-and-mysql-reference.md](oracle-and-mysql-reference.md) |

Rules that hold across areas:

- An index is a trade: every index speeds some reads and slows every write.
  Name the query it serves and the write cost it adds.
- Fix the query or the plan before adding an index and fix the transaction before changing the isolation level.
- A DDL statement on a large table is a lock request until proven otherwise.
  Use the engine's online or concurrent option and set a lock timeout.
- A change that the previous release of the code cannot run against is not safe to deploy first.
- Every migration states how it is undone or why it can only be rolled forward.
- A pool is sized from the database limit divided by the instance count, never from a guess of "more is faster".
- A rename, a type change and a NOT NULL are each their own steps.
- A holding rename is reversible and a committed `DROP` is not: after a drop the rollback is a tested restore with the rows written since reconciled, never a down migration ([safe-migrations.md](safe-migrations.md)).
- A backfill on a live table races its writers: writers set the column first, the job fills only `NULL` rows and NOT NULL arrives through a `NOT VALID` check, a final sweep and a validate ([safe-migrations.md](safe-migrations.md)).

## Example: NOT NULL column on a large PostgreSQL table

Goal: add `orders.fulfilment_state` as NOT NULL to a table with about 200M rows, with no write outage.
The row count, the PostgreSQL version and the kind of default are stated inputs: confirm them first.

Path A, a constant default on PostgreSQL 11 or later.
`ALTER TABLE orders ADD COLUMN fulfilment_state text NOT NULL DEFAULT 'pending'` is metadata-only.
The engine stores the default and does not rewrite the table.
It still takes a brief ACCESS EXCLUSIVE lock, so set `lock_timeout` and retry so the statement gives up instead of queueing behind a long transaction and blocking everything after it.
Deploy the code that writes the column, then build any index as in step 7 below.

Path B, a volatile default, a value computed from other columns, an older version or another engine.
The table keeps taking writes during the backfill, so step 2 below must be live before step 3 starts and the full race analysis is in [safe-migrations.md](safe-migrations.md).
Here the default is the premise: each row gets `now()`, `gen_random_uuid()` or a value derived from existing columns, such as `fulfilment_state` from `shipped_at` and `paid_at`.
A one-statement add can rewrite the table under an exclusive lock for the whole rewrite.

1. Expand: add the column nullable with no default, which is a metadata-only change.
   Set `lock_timeout` as in Path A.
2. Deploy code that writes the new column on every insert and update and tolerates null on read.
3. Backfill existing rows in batches by primary key range, each in its own short transaction and each guarded with `WHERE fulfilment_state IS NULL` so it never overwrites a value a writer set.
   Pause between batches and check replica lag.
   Loop on the count of NULL rows, not on a key high-water mark.
4. Add a `CHECK (fulfilment_state IS NOT NULL) NOT VALID` constraint once the previous release has drained.
   It refuses new NULLs from then on.
   Sweep the rows that arrived since the backfill ended, then run `VALIDATE CONSTRAINT`, which does not block writes.
5. Set NOT NULL.
   On current PostgreSQL versions a validated check constraint lets the engine skip the full table scan: check current documentation for the version in use.
   Drop the redundant check afterward.
6. Set the default last if the code does not set it.
7. Build any supporting index with `CREATE INDEX CONCURRENTLY`, outside a transaction and check that it did not leave an invalid index behind.

Rollback: on Path A drop the column.
On Path B steps 1 to 3 are undone by dropping the column or ignoring it.
After step 4 the rollback is to drop the check constraint, which is safe.
After step 5 the check is gone, so the rollback is `ALTER TABLE ... ALTER COLUMN ... DROP NOT NULL`, which is also safe.
Dropping the old column or table later is a different kind of step: rename it aside first, because a committed drop can only be undone by a restore.
Verification: run the whole sequence on a copy of production data, watch lock waits and replica lag while it runs and record the longest lock held.
For SQL Server and MySQL, check current documentation for which column adds are metadata-only.
The full table of steps per risky change is in [safe-migrations.md](safe-migrations.md).

## Difficult case: the rollback that is really a roll-forward

A team backfills a new column, deploys code that writes only the new column and then drops the old one.
Two days later the release is faulty and they want to roll back.
The old column has no data from the last two days, so a code rollback reads stale values.
The honest plan says so before the deploy: until the contract step, keep dual writes to both columns, so the code can roll back.
After the contract step the only safe path is roll forward with a fix.
State the point of no return in the migration notes and gate the contract step on a soak period the team chooses.

## Failure modes of this skill

- Adding an index because a plan shows a scan, when the scan is correct because the query reads most of the table.
- Tuning from an estimated plan or from a development database with different data.
- Raising the pool size to hide a slow query.
- Treating `READ COMMITTED` as a guarantee against lost updates.
- A migration that works on an empty test database and locks production.
- Quoting a lock behaviour or a limit from memory for the wrong version.
- Running DDL or a migration against a real database instead of drafting it.
- Fixing ORM schema syntax here instead of handing it to the pro-data skill.

## Output

Write a short change note with these sections: engine and version, evidence (plan, sizes, settings), the change as a draft file or command, the write and lock cost, the deploy order, the rollback or roll-forward plan, verification and open questions.
Mark every unmeasured figure UNSET.

## Verification

- The plan before and after is recorded, with run-time numbers, for each performance claim.
- Every DDL statement names its lock behaviour for the stated engine version or says "check current documentation".
- Every index names the query it serves and its write cost.
- Every migration shows the order against the code deploy and a rollback or roll-forward plan.
- The sequence was run, or is listed to be run, on a copy of production-sized data.
- Nothing was executed against a real database by this skill.
- Offer an independent pass with the `database-reviewer` subagent before the change merges.
