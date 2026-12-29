# Safe migrations

Return to [SKILL.md](SKILL.md) for the rules.
This skill drafts migrations for review.
It never runs them against a real database.

## The pattern: expand, migrate, contract

1. Expand: add the new structure in a way the current code ignores.
2. Migrate: deploy code that writes both shapes, then backfill old rows.
3. Switch: deploy code that reads the new shape.
4. Contract: remove the old structure after a soak period.

Every step must be safe to deploy while the previous release still runs.
Run the previous release's tests against the expanded schema.

## Deploy order

- Additive change: migration first, code second.
- Destructive change: code first, migration last, once nothing reads the old shape.
- Never ship a destructive migration and the code that stops using it in one deploy.
  During a rolling deploy both releases run at once.
- Migration ordering inside a repository is the file order.
  Do not edit a migration that has been applied anywhere.
  Add a new one.

## Locks and timeouts

- Set a lock timeout for every DDL statement so a blocked change fails instead of queueing and stalling traffic behind it.
- Set a statement timeout for backfill batches.
- Retry a timed-out DDL at a quieter time.
- Check current documentation for which operations are online on the engine version in use.

## Step table per risky change

| Change | Safe steps | Rollback |
| --- | --- | --- |
| Add nullable column | Add column with no default | Drop column |
| Add NOT NULL column with a constant default (PostgreSQL 11 or later) | One `ALTER TABLE ... ADD COLUMN ... NOT NULL DEFAULT <constant>`: metadata-only, no rewrite, short lock. Set `lock_timeout` and retry. | Drop column |
| Add NOT NULL column with a volatile or computed default, or on an older version (PostgreSQL, large table) | Add nullable. Ship writers that set it on every insert and update. Backfill in batches that cannot overwrite a writer's value. Add check constraint NOT VALID. Sweep the rows that arrived late. Validate. Set NOT NULL. Drop the check. Full sequence in [The NOT NULL transition](#the-not-null-transition). | Drop constraint, then column |
| Add NOT NULL column (SQL Server, Azure SQL) | Add nullable. Backfill in batches. Add a `CHECK (col IS NOT NULL)` constraint `WITH NOCHECK` first, sweep, make it trusted, then `ALTER COLUMN`: a bare check for nulls followed by `ALTER COLUMN` is a check-then-act race. See [SQL Server and Azure SQL](#sql-server-and-azure-sql). | Alter back to nullable |
| Add index | PostgreSQL: `CREATE INDEX CONCURRENTLY` outside a transaction, then check it is valid. SQL Server: `WITH (ONLINE = ON)` where the edition supports it. MySQL: online DDL with `ALGORITHM=INPLACE, LOCK=NONE` where supported. | Drop index concurrently |
| Add foreign key | PostgreSQL: add `NOT VALID`, then `VALIDATE CONSTRAINT`. Index the child column first. | Drop constraint |
| Add unique constraint | Build a unique index concurrently, then attach it as a constraint. Deduplicate data first. | Drop constraint |
| Rename column | Add new column, dual write, backfill, switch reads, stop writing old, drop old. Or rename and expose the old name through a view during transition. | Keep dual writes until contract |
| Rename table | Create a view under the old name over the new table, move callers, drop the view | Drop the view, rename back |
| Change column type | New column of the new type, dual write, backfill, switch, drop. A direct type change can rewrite the table: check current documentation. | Keep old column until contract |
| Drop column | Remove all reads and writes in code, deploy and wait out the soak. Then `DROP COLUMN`, which is the point of no return. | Before the drop: roll the code back. After the drop: a restore (see [Recovery after destructive loss](#recovery-after-destructive-loss)), never a down migration |
| Drop table | Stop all use, rename to a holding name and soak. Then `DROP TABLE`, which is the point of no return. | Before the drop: rename back. After the drop: a restore (see [Recovery after destructive loss](#recovery-after-destructive-loss)) |
| Split or merge tables | Expand with the new table, dual write, backfill, switch reads, contract | Keep dual writes until contract |
| Bulk data fix | Batched updates by key range with pauses | Keep a copy of changed keys and old values |

## Backfills

- Batch by primary key range or by a cursor, in small transactions.
  A single transaction over millions of rows holds locks, bloats the log and blocks vacuum.
- Make the job idempotent and resumable: it records the last key done and a rerun does no harm.
- Throttle on replica lag and on lock waits.
- Run it outside peak hours and give it a kill switch.
- Verify with a count of rows still unfilled, not with a log line.
- Keep the backfill separate from the schema migration so it can be paused.
- A backfill on a table that takes writes races those writes.
  The next section says how.

## Backfills under concurrent writers

A table that stays live during the backfill has three kinds of rows: old rows the job must fill, rows inserted after the job started and rows the application updates while the job runs.
A job that handles only the first kind leaves a hole.
A write path that never maintains the new column leaves stale values.

How the race goes wrong:

- Insert race: the job walks a key range up to the maximum id it saw at the start.
  Rows inserted afterward carry a NULL in the new column.
  Keys that are not monotonic (random UUIDs, ids from several writers) can also land below the job's cursor.
- Unmaintained write path: the application updates the source column and never touches the new column.
  Every change after the job passed a row leaves the derived value stale and nothing repairs it.
  A backfill fixes a row once, so the writers have to keep it right afterward.
- Stale overwrite, only for a job that reads rows into the application and writes them back: the application changes the source column between the read and the write.
  The job's write puts a value derived from the old source into the new column.
  A single `UPDATE t SET new_col = f(source_col) WHERE ...` has no such window.
  On PostgreSQL under READ COMMITTED a row changed by a concurrent transaction is re-evaluated against its latest committed version before the update applies.
  SQL Server takes update locks while it reads.
  Under a stricter isolation level the engine may raise a serialization error instead, so the batch retries.
  Check current documentation for the isolation level and engine in use.
- Rolling deploy: during the rollout the previous release still inserts rows without the new column.
  The count of unfilled rows rises after the job finished.

Keep new rows populated while the backfill runs, in this order:

1. Expand: add the new column nullable.
2. Make every writer set it on every insert and update.
   That includes each service, scheduled job, import script and admin tool that writes the table, not only the main application.
   Where a writer cannot be changed or found, add a trigger that computes the new column from the source columns on insert and update.
   A trigger also covers the previous release during a rolling deploy.
   A trigger costs write time and is dropped at contract.
   Application dual-write costs nothing at the database but misses any writer that was not updated.
3. Only after step 2 is live everywhere, start the backfill.
   From then on the set of rows needing a fill only shrinks.
4. Write each batch so it cannot overwrite a value a writer set: `UPDATE ... SET new_col = <derived> WHERE <key range> AND new_col IS NULL`.
   A job that reads rows into the application and writes them back needs more: update with the source value as a compare-and-set condition or lock the batch rows (`SELECT ... FOR UPDATE`, with `SKIP LOCKED` if skipped rows are picked up on the next pass).
   A single-statement `UPDATE` computed from the row needs neither.
   It still needs step 2 so later changes to the source column reach the new column.
5. Loop on the query `count(*) WHERE new_col IS NULL`, not on a key high-water mark.
   Stop only when it returns zero after the previous release has fully drained.
   An index on `(id) WHERE new_col IS NULL` (PostgreSQL partial index) keeps that query and the batches cheap; drop it at contract.
6. Record the count and the time of the final zero in the change note.

## The NOT NULL transition

The goal is a NOT NULL column on a large live table with no long exclusive lock.
The sequence below is for PostgreSQL.
For SQL Server, Azure SQL and other engines see the notes after it.

1. Add the column nullable.
2. Ship writers that set it and a trigger where a writer cannot be changed.
3. Backfill under concurrent writers as above.
4. Drain the previous release.
   Until it is gone, a NOT NULL guard would turn its inserts into errors.
5. `ALTER TABLE t ADD CONSTRAINT t_col_nn CHECK (col IS NOT NULL) NOT VALID`.
   The constraint is applied to subsequent inserts and updates from now on, so a stray writer fails loudly instead of leaving a new NULL.
   Existing rows are not checked yet.
6. Sweep the rows that arrived between the end of the backfill and step 5: rerun the batch update with `WHERE col IS NULL`.
   The set can only shrink now because step 5 refuses new NULLs.
7. `ALTER TABLE t VALIDATE CONSTRAINT t_col_nn`.
   It scans the table under a SHARE UPDATE EXCLUSIVE lock, which allows normal reads and writes.
   If it fails, NULLs remain: find them with the unfilled query, fill them and rerun.
8. `ALTER TABLE t ALTER COLUMN col SET NOT NULL`.
   With a valid check constraint that proves no NULL can exist, PostgreSQL skips the table scan.
   Set `lock_timeout` as for any DDL.
9. Drop the check constraint.

The gap that sinks naive plans is between the end of the backfill and the constraint.
Rows written in that gap by the previous release, a script or an import that sets the column to NULL explicitly are unfilled rows the job never saw.
Running `SET NOT NULL` straight after the backfill has two outcomes, both bad.
The command scans the table under an ACCESS EXCLUSIVE lock, blocking reads and writes while it scans.
It fails and rolls back when the scan reaches a NULL, so the wait buys nothing.
The `NOT VALID` check in step 5 closes the gap because it refuses new NULLs before the final sweep and validation.

### SQL Server and Azure SQL

`ALTER COLUMN ... NOT NULL` scans the table under a schema modification lock.
Verifying that no NULL exists and then running `ALTER COLUMN` is a check-then-act race: a writer can insert a NULL between the two statements and the `ALTER` fails after its scan or waits on the lock and blocks traffic behind it.
Close the gap the way the PostgreSQL sequence does:

1. Add `CHECK (col IS NOT NULL)` `WITH NOCHECK`.
   New and changed rows must satisfy it from now on, so a stray writer fails loudly.
2. Sweep the rows that are still NULL with batched updates.
3. `ALTER TABLE t WITH CHECK CHECK CONSTRAINT c` to validate the existing rows and make the constraint trusted.
4. Run `ALTER COLUMN ... NOT NULL` with a lock timeout set (`SET LOCK_TIMEOUT`), then drop the check.

Whether a trusted check constraint lets `ALTER COLUMN` skip the scan is UNVERIFIED here.
Time the `ALTER COLUMN` on a production-sized copy before choosing a window.

### Other engines

Check current documentation for the version in use.

- MySQL: the change runs in place with a table rebuild.
  Run it through an online schema change tool or in a window and measure the rebuild on a copy.
- Oracle: `ENABLE NOVALIDATE` then `VALIDATE` is the equivalent of the PostgreSQL pair.

## Reversible holding rename versus committed drop

These two look alike in a migration file and are not alike in recovery.

| | Holding rename | Committed `DROP` |
| --- | --- | --- |
| What happens | The table or column is renamed aside, for example `orders_legacy` to `zz_hold_orders_legacy_2026_12` | The object is removed |
| Data | Intact, on disk and in the same backups | Gone from the live database |
| Rollback | A rename back, a metadata change that takes seconds | A restore from a backup or a point in time. A migration down cannot bring the rows back. |
| Cost of being wrong | A failed query that shows which caller still used it | Lost rows and an incident |
| Point of no return | Not reached | The moment the `DROP` commits |

A `down` script that runs `CREATE TABLE` with the old definition restores the structure and none of the rows.
It is not a rollback of a drop and the change note must not call it one.

A holding rename is a test of the claim "nothing uses this".
Check what follows the rename before relying on it:

- On PostgreSQL a view or a foreign key refers to the table by object id, so it follows the rename and keeps pointing at the held table.
  List dependents (`pg_depend`, `information_schema.view_table_usage`) before the rename.
  Other engines resolve some references by name and break them instead: check current documentation.
- Indexes, constraints and sequences keep their old names.
  Note them so a later re-create does not collide.
- A rename takes a brief exclusive lock, so set a lock timeout as for any DDL.

Do the `DROP` only after a soak long enough to include the longest cycle of the business (a month-end job, a quarterly report) and after the recovery checks below pass.
Take an export of the object (a dump of the one table) immediately before the drop and keep it with the change.

## Recovery after destructive loss

When a committed drop, a bad `DELETE` or an overwrite loses data, the way back is a restore.
A restore that has not been tested to a scratch target is a hope.
Before the destructive step and again during the incident, the plan needs these:

1. Name the recovery source and what it covers.
   - PostgreSQL: a base backup plus a continuous archive of write-ahead log files gives point-in-time recovery to a chosen time after the base backup.
     It needs an unbroken run of archived files from the base backup forward.
   - SQL Server: the full recovery model with log backups gives point-in-time restore through `RESTORE LOG ... WITH STOPAT`.
     Under the simple recovery model there are no log backups, so any retained full or differential backup can be restored but there is no point-in-time restore between them.
   - Managed services: point-in-time restore inside the retention window, for example Azure SQL Database, which restores into a new database and cannot overwrite the existing one.
     Check the retention window and restore options for the service and tier in use.
   - Only nightly dumps: the recovery point is the last dump and the writes since it are lost unless they can be replayed.
     Say that number to the owner before the destructive step.
2. Restore to a scratch target, never over the live database.
   Time it and record the result.
   A restore that has never been run does not count as recovery.
3. Pick the restore point deliberately: just before the damage.
   Find it from the deploy time, the audit log or the application log and say how confident the time is.
4. Reconcile the rows written after the restore point.
   The live database kept accepting writes while the restore ran.
   Choose one path and name it:
   - Copy only the lost objects or rows from the scratch database into live, keyed by primary key, leaving everything newer untouched.
   - Cut over to the restored database and replay the writes made after the restore point from a log, a queue or an outbox.
   Either way list the window, count the rows written inside it and name who owns each gap.
5. Verify before re-pointing traffic:
   - Row counts and checksums on key tables match expectations.
   - Foreign keys, constraints and indexes are present and valid.
   - Sequences and identity counters are set above the largest key in the restored data or the first insert collides.
   - A copy of the application passes a smoke test against the restored target.
6. Re-point deliberately, with the old database kept until the owner signs off.
   Keep the scratch copy and the evidence until the reconciliation is closed.

Where a platform offers no point-in-time restore for the object (some managed tiers, some non-relational stores), say so and describe the recovery point that does exist.

## Worked counterexamples

Both cases are fictional (Quillmark, an order service on PostgreSQL).

### The rollback that is a restore

The old plan for retiring the table `invoice_drafts`:

```
up:   DROP TABLE invoice_drafts;
down: ALTER TABLE invoice_drafts_old RENAME TO invoice_drafts;   -- "rollback: rename back"
```

Why it is wrong: no step renames the table aside, so `invoice_drafts_old` does not exist.
The `DROP` commits and the rows are gone.
The rename in `down` fails and a recreated empty table would not hold the data either.

The corrected plan has two migrations, weeks apart:

1. `ALTER TABLE invoice_drafts RENAME TO zz_hold_invoice_drafts_2026_12`, with a lock timeout.
   Rollback is the rename back.
   Watch the error logs for callers that still need the table through a full month-end cycle.
2. `DROP TABLE zz_hold_invoice_drafts_2026_12`, only after a table export is taken and a point-in-time restore to a scratch database has been run and timed.
   Rollback after this step is the recovery procedure above: restore to scratch, reconcile the rows written after the restore point, verify and then re-point.
   The change note says "roll-forward only" for this step.

### The backfill that leaves NULLs and stale values

The old plan for `orders.region_code`, derived from `shipping_country`:

```
UPDATE orders SET region_code = region_for(shipping_country)
 WHERE id <= 41000000;   -- in batches, 41000000 = max id at the start
ALTER TABLE orders ALTER COLUMN region_code SET NOT NULL;   -- the next morning
```

The order service's update path is `UPDATE orders SET shipping_country = $2 WHERE id = $1`.
It never touches `region_code`.

Why it is wrong:

- Rows inserted after the job started have ids above 41000000.
  The previous release and the bulk importer still insert rows without `region_code`.
- The write path does not maintain the column.
  A customer who corrects a shipping country after the job passed the row leaves a `region_code` for the old country.
  No later step repairs it.
  The batch statement itself is not the problem: a single `UPDATE` computed from the row sees the latest committed `shipping_country` for each row it touches.
  The defect is that the application never sets `region_code` when the country changes.
- `SET NOT NULL` scans every row under an ACCESS EXCLUSIVE lock.
  It blocks orders for the length of the scan and then fails on the first stray NULL.
  Adding the guard does not fix the stale values either: a constraint that says the column is not NULL says nothing about it being right.

The corrected plan follows [The NOT NULL transition](#the-not-null-transition).
First the writers change: the insert sets `region_code` and the country update becomes `SET shipping_country = $2, region_code = region_for($2)`.
The importer's `COPY` column list gains the column or a trigger computes it on insert and update, which also covers the previous release during the rollout.
This is live everywhere before the backfill starts.
The backfill then fills only NULL rows (`WHERE region_code IS NULL`) and loops until the count of NULL rows is zero after the old release drains.
Then the `NOT VALID` check, a final sweep, `VALIDATE CONSTRAINT`, `SET NOT NULL` and the check's removal.
Rows inserted between the end of the backfill and the check are found by the sweep because the check refuses any new NULL from that point.

## Rollback or roll-forward

State which one it is before the deploy.

- A rollback is possible while the old structure still exists and still receives writes.
  A holding rename keeps the data, so renaming back is a rollback.
  A committed `DROP` is not: the data is gone and the way back is a restore.
- Once data is dropped or rewritten without a copy, the only way back is a restore, which loses later writes unless they are reconciled.
  Call that a roll-forward and say what the fix path is (see [Recovery after destructive loss](#recovery-after-destructive-loss)).
- Keep a restore point or snapshot before a destructive step and note where the point of no return sits.
- Before the point of no return, show a restore tested to a scratch target.
- A migration with a down script nobody has run is not a rollback plan.
  Run the down script on a copy.

## Testing

- Run the full sequence on a copy with production-shaped data and record the lock waits and the duration.
- Run the previous release's test suite against each intermediate schema.
- Test the down path or the roll-forward fix.
- Compare schema after the migration against the model the code expects, in CI.

## Not covered here

ORM migration tooling syntax (Prisma Migrate, Drizzle Kit) belongs to the pro-data skills.
Come back here for the lock and ordering risk of the SQL they generate.
