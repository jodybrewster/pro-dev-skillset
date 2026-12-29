# Failover and restore drills

Return to [SKILL.md](SKILL.md) for the rules.
[backup-and-restore.md](backup-and-restore.md) and [replication-and-ha.md](replication-and-ha.md) say what to have.
This file is how to test it and what the results mean.
The skill drafts the drill plan.
A person runs it in an approved environment or window.

## RPO and RTO belong to the owner

The review never supplies a recovery point or recovery time objective.
Ask the owner for both, per system and per failure class (bad delete, node loss, zone loss, region loss, corruption, credential compromise).
When unstated, write UNSET and report only what the configuration allows: the interval between recovery points, the replica lag measured at peak and the restore time measured in a drill.
Then say: "this meets or does not meet the number you gave", never "this meets best practice".

## Restore drill protocol

1. Choose the failure to simulate and the target point in time.
2. Restore into a separate, isolated environment with network access to nothing in production, using the same procedure and credentials path the on-call person would use.
3. Start a clock at the request and record stages: request accepted, restore complete, instance online, application able to connect, first successful business query.
4. Verify content, not completion:
   - row counts and checksums on key tables against a known reference (a count captured before the target time, or the source for an earlier point),
   - the latest record's timestamp against the target time (the data-loss window actually achieved),
   - referential integrity checks and an application smoke test.
5. Record who ran it, how long it took, anything undocumented the person had to know and anything that failed.
6. Compare: measured end-to-end time against the owner's RTO, measured data-loss window against the owner's RPO.
7. Delete the restored copy.
8. Schedule the next drill and assign an owner.
   Repeat after a major change (version, topology, size growth, key rotation).

What a drill must surface:

- The restore time grows with data size: the last drill's number is not valid after the data doubles.
- Permissions, logins, jobs, extensions, linked servers and configuration that live outside the backup.
- Encryption key availability.
- Backups that restore but whose newest log segments are missing.
- Documentation drift.

## Failover drill protocol

1. State what is being tested: planned switchover, unplanned automatic failover, forced failover with data loss, regional failover.
2. Pre-checks: replica health, lag at the start, application retry settings, connection pool behaviour, who is on call.
3. Run in a non-production environment that matches production's topology, or in an approved production window with a rollback.
4. Measure: detection time, promotion time, time until the application serves requests, errors seen, in-flight transactions lost, lag at the moment of failover.
5. Look for: stale DNS or cached addresses, pools that keep dead connections, writes sent to the old primary, a read replica promoted without its configuration, logical replication slots or subscriptions that do not follow, jobs that run on both nodes, monitoring that stays pointed at the old primary.
6. Test failback: how the old primary rejoins and how split brain is prevented (fencing).
7. Compare the measured time to the owner's RTO and the data loss to RPO.

## Reporting

A one-page record: date, scenario, environment, steps, timings, checks, defects, fixes, next date.
A drill with no failures is still reported with the evidence.
A gap between measured and stated objectives is a finding for the owner: either the architecture changes or the objective does.

## Failure modes

- Declaring a backup good from job success.
- Restoring to a convenient environment that has access the on-call person will not have at 3 am.
- Timing only the restore and not the application reconnect.
- A drill that never gets repeated.
- Reporting a measured number as the guaranteed number.
