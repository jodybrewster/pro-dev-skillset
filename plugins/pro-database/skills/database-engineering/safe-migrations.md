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
| Add NOT NULL column with a volatile or computed default, or on an older version (PostgreSQL, large table) | Add nullable. Write new column in code. Backfill in batches. Add check constraint NOT VALID. Validate. Set NOT NULL. Drop the check. | Drop constraint, then column |
| Add NOT NULL column (SQL Server, Azure SQL) | Add nullable. Backfill in batches. Set NOT NULL after verifying no nulls. Check current documentation for online behaviour. | Alter back to nullable |
| Add index | PostgreSQL: `CREATE INDEX CONCURRENTLY` outside a transaction, then check it is valid. SQL Server: `WITH (ONLINE = ON)` where the edition supports it. MySQL: online DDL with `ALGORITHM=INPLACE, LOCK=NONE` where supported. | Drop index concurrently |
| Add foreign key | PostgreSQL: add `NOT VALID`, then `VALIDATE CONSTRAINT`. Index the child column first. | Drop constraint |
| Add unique constraint | Build a unique index concurrently, then attach it as a constraint. Deduplicate data first. | Drop constraint |
| Rename column | Add new column, dual write, backfill, switch reads, stop writing old, drop old. Or rename and expose the old name through a view during transition. | Keep dual writes until contract |
| Rename table | Create a view under the old name over the new table, move callers, drop the view | Drop the view, rename back |
| Change column type | New column of the new type, dual write, backfill, switch, drop. A direct type change can rewrite the table: check current documentation. | Keep old column until contract |
| Drop column | Remove all reads and writes in code, deploy, wait out the soak, then drop | Roll forward: restore from backup is the only path to the data |
| Drop table | Stop all use, rename to a holding name, wait, then drop | Rename back |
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

## Rollback or roll-forward

State which one it is before the deploy.

- A rollback is possible while the old structure still exists and still receives writes.
- Once data is dropped or rewritten without a copy, the only way back is a restore, which loses later writes.
  Call that a roll-forward and say what the fix path is.
- Keep a restore point or snapshot before a destructive step and note where the point of no return sits.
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
