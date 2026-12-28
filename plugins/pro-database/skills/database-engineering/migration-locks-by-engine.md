# Lock behaviour of schema changes by engine

Return to [SKILL.md](SKILL.md) for the rules.
[safe-migrations.md](safe-migrations.md) has the expand and contract steps.
This file is what each engine does to concurrent traffic when the DDL runs.
Behaviour changes by version and edition: confirm each row in current documentation before shipping.

## The queue problem

On every engine a DDL statement that needs a strong lock waits for the existing transactions and then blocks every new one behind it.
The harm is the wait, not the work.
So set a short wait limit and retry.

| Engine | Wait limit | Check for blockers first |
| --- | --- | --- |
| PostgreSQL | `SET lock_timeout = '3s'` in the migration session, retry in a loop with a pause | `pg_stat_activity` for `idle in transaction` and old `xact_start` |
| SQL Server | `SET LOCK_TIMEOUT 3000`, `WAIT_AT_LOW_PRIORITY` for online index operations and partition switching where supported | `sys.dm_tran_locks`, open transactions via `DBCC OPENTRAN` |
| MySQL | `SET lock_wait_timeout = 3` (metadata locks) | `performance_schema.metadata_locks`, `SHOW PROCESSLIST` for long transactions: a long read-only transaction also holds a metadata lock |
| Oracle | `ALTER SESSION SET DDL_LOCK_TIMEOUT = 3` | `V$LOCK`, `DBA_BLOCKERS` |

## Common changes

| Change | PostgreSQL | SQL Server | MySQL InnoDB | Oracle |
| --- | --- | --- | --- | --- |
| Add nullable column | Metadata only, brief lock | Metadata only | `ALGORITHM=INSTANT` on 8.0.12 and later for many cases | Metadata only |
| Add column with constant default | Metadata only on 11 and later | Metadata only on 2012 Enterprise and later for NOT NULL with a constant: verify edition | Instant in many cases on 8.0.12 and later | Metadata only on 11g and later for NOT NULL with default, 12c and later for nullable |
| Add index | `CREATE INDEX CONCURRENTLY`, two table scans, can leave an invalid index | `WITH (ONLINE = ON)` where edition allows, `RESUMABLE = ON` on recent versions | In place, concurrent DML allowed for secondary indexes, check the doc table | `CREATE INDEX ... ONLINE` (Enterprise) |
| Change type | Usually a rewrite under exclusive lock, a few binary-compatible exceptions | Rewrite for most, some metadata-only widenings | Mostly a table rebuild | `DBMS_REDEFINITION` for online |
| Add foreign key | `NOT VALID` then `VALIDATE CONSTRAINT` (shares lock, allows writes) | `WITH NOCHECK` then `ALTER TABLE ... WITH CHECK CHECK CONSTRAINT ...`: the constraint stays untrusted (`is_not_trusted = 1`) until that validating step runs (a plain `CHECK CONSTRAINT` does not validate) | Needs an index on the child, may rebuild | `ENABLE NOVALIDATE` then `VALIDATE` |
| Drop column | Metadata only, space returned later | Metadata then space reclaimed on rebuild | Rebuild unless instant | `SET UNUSED` then drop later |
| Add NOT NULL on existing column | Validated check constraint lets the engine skip the scan (12 and later) | Scans the table under a schema modification lock: check | In place with rebuild | `ENABLE NOVALIDATE` pattern |

Where the engine has no online path (MySQL operations that copy the table, large type changes), use an online schema change tool that builds a shadow table and swaps it and plan for the replica lag and disk space it needs.

## Index build discipline

- PostgreSQL: run outside a transaction, check `pg_index.indisvalid` afterwards, expect build time of two scans of the table and wait for old snapshots.
  A long transaction elsewhere stalls the end of the build.
- SQL Server: online builds need extra tempdb and log and long builds hold the log if the log backup does not truncate.
  Check the version for resumable builds.
- MySQL: watch metadata lock waits at the start and the end of an in-place build.
- All: run it off-peak, watch replica lag, keep the previous index until the new one is proven when replacing.

## Failure modes

- A migration that works in seconds on a small table and queues for minutes on production because a reporting transaction was open.
- No retry loop, so one timeout fails the deploy and nobody knows whether the change half-applied.
- `CREATE INDEX CONCURRENTLY` inside a migration tool's transaction wrapper.
- Declaring a change "online" from a blog post for a different version.
