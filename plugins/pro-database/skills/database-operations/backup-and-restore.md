# Backups and restore

Return to [SKILL.md](SKILL.md) for the rules.

## Backup is a claim, restore is the proof

A backup job that reports success shows only that files were written.
Restore shows the data is usable, complete and fast enough.
Treat a database with no recorded restore as unprotected.

## What to review

- Types in use: full, differential, transaction log or write-ahead log archive, snapshot, export.
  Which ones give point-in-time restore on this engine and tier.
- Frequency and retention against RPO.
  RPO cannot be better than the gap between recoverable points.
- Location: a separate account, region or subscription from the database.
  A backup in the same failure domain is not a backup against that failure.
- Protection: encryption at rest, access limited to a few identities, deletion protection or immutability where the platform offers it.
  Ransomware and a rogue admin both target backups.
- Key management: the restore needs the key.
  Know where it lives and who can reach it during an incident.
- Coverage: every database, every container and every file store the data depends on.
  Configuration, secrets and users outside the database are part of recovery too.
- Check current documentation for the retention window and restore options of the service and tier in use.

## Per engine pointers

- Azure SQL: automated backups with point-in-time restore inside the retention window, with long-term retention as an option.
  Restore creates a new database.
- SQL Server on a virtual machine: full, differential and log backups to storage you own, restored with a chain of files.
- PostgreSQL: base backups plus archived write-ahead log for point-in-time recovery.
  Managed services offer it as a setting.
- MySQL: logical dumps or physical backups plus binary logs for point-in-time.
- Cosmos DB: continuous backup mode gives point-in-time restore and periodic mode gives snapshots.
  Restore creates a new account.
  Check current documentation for the retention and restore limits of each mode.
- MongoDB: managed cluster snapshots with oplog for point-in-time, or `mongodump` for small data.
- Neo4j: online backup in supported editions.
  Check current documentation for edition support.

## Restore drill

Run in an isolated, non-production environment.
Never restore over the live database.

| Step | Record |
| --- | --- |
| Pick the scenario: bad delete, corrupt deploy, region loss or ransomware | Scenario and the point in time chosen |
| Start the clock when the incident is declared in the drill | Start time |
| Locate the backup and the key | Minutes to find them and who did |
| Request the restore | Request time |
| Wait for the restore to finish | Duration of the restore itself |
| Bring up a database the application can use: users, firewall, connection string | Minutes to usable |
| Run checks: row counts on key tables, checksums or sample queries, latest record time | Result of each check |
| Point a copy of the application at it and run a smoke test | Pass or fail |
| Stop the clock | Total time |
| Delete the restored copy | Done |

Compare the total time to RTO and the age of the newest restored record to RPO.
File a gap for each miss.
Schedule the next drill and re-run after any change in size, tier, region or backup settings.
Restore time grows with data size, so a drill from last year proves less each month.

## Point-in-time restore and RPO

- The RPO for a bad delete is the granularity of the recoverable points, not the replica lag.
- Choose the target time just before the damage and know how to find it: audit log, application log or commit time of the faulty deploy.
- To recover one table or a few rows, restore to a side database and copy the rows back.
  Plan the merge, since live data changed after the damage.

## After a destructive loss

A committed `DROP`, a bad `DELETE` or an overwrite is recovered by a restore, not by a migration down.
A holding rename (the object renamed aside with its data intact) is reversible by renaming back and is not this case.
The recovery has five parts:

1. Restore to a scratch target, never over the live database and time it.
2. Use point-in-time restore where the engine or service gives it: PostgreSQL with a base backup and archived write-ahead log, SQL Server with the full recovery model and log backups (`RESTORE LOG ... WITH STOPAT`) or a managed service inside its retention window.
   Say what the recovery point is when none exists.
3. Pick the target time just before the damage.
4. Reconcile the rows written after the restore point, because the live database kept taking writes: copy only the lost rows back by key, or cut over and replay the later writes from a log, queue or outbox.
   Count the rows in the window and name an owner for each gap.
5. Verify before re-pointing traffic: row counts and checksums, constraints and indexes, sequences set above the largest restored key and a smoke test of the application against the restored copy.

The migration-side view, with a worked case, is in `database-engineering` under safe migrations.

## Gaps that are usually Blocker or Major

- No restore ever recorded.
- Backups in the same account or region as the database with no second copy.
- Backup deletion open to the same identity that runs the application.
- No named person who can find the key and run the restore.
- RTO stated but measured restore time exceeds it.
