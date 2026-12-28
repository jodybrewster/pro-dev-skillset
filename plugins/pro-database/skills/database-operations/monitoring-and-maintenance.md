# Monitoring, capacity and maintenance

Return to [SKILL.md](SKILL.md) for the rules.

## Signals to have

An alert that nobody acts on is noise.
For each signal below write who gets it and which runbook step follows.

| Signal | Why | Source |
| --- | --- | --- |
| Slow queries | Finds regressions and missing indexes | Slow query log, Query Store, `pg_stat_statements`, profiler |
| Wait statistics | Shows what the engine waits on: locks, IO, memory | Wait stats views, performance insights |
| Blocking and deadlocks | A deadlock count above baseline is an incident signal | Deadlock events, lock wait logs |
| Connection count against limit | Pool exhaustion precedes an outage | Server metrics |
| Replication lag | Staleness and RPO exposure | Replica metrics |
| Storage used and growth rate | Disks fill at 3 a.m. | Storage metrics, table size trend |
| Log or WAL growth | A stuck transaction or replica holds the log | Log usage metrics |
| Backup success and age of last restorable point | Silent backup failure | Backup job status |
| Cosmos DB throttling | 429 responses and normalized RU per partition | Service metrics by partition |
| Errors and failed logins | Misconfiguration and attack | Audit log |
| Long-running transaction age | Holds locks and blocks cleanup | Activity views |

Baseline each signal first.
Alert on deviation from the baseline plus a few hard limits, such as free storage and connection ceiling.
Never copy a threshold from another system.
Mark each threshold UNSET until someone measures.

## Cosmos DB throttling

A 429 means the container or a partition range ran out of request units.
Check whether the load is spread or concentrated on one logical partition before buying more throughput.
Look at normalized RU consumption per partition key range.
A hot partition shows one range near the ceiling while the others idle.
That is a design problem for `database-design`, not a capacity problem.
Check current documentation for autoscale behaviour and limits.

## Capacity and growth

- Chart size per table or container, row growth and index growth over time.
- Project when the current allocation runs out and what the next tier or step costs.
  Use measured growth, never a guess.
- Note the large items: a log table, an events table or blobs in rows.
- Retention rules reduce growth.
  See [ownership-lineage-retention.md](ownership-lineage-retention.md).
- Plan for the cost and time of restore, index rebuild and migration at the next size, since they grow with data.

## Maintenance

- PostgreSQL: autovacuum cleans dead rows and updates statistics.
  Watch dead tuple counts, vacuum lag and table bloat.
  Long transactions and unused replication slots block cleanup.
  Check current documentation before changing autovacuum settings per table.
- SQL Server and Azure SQL: statistics updates and index maintenance.
  Rebuild or reorganise by fragmentation and page count thresholds from current documentation.
  Many managed services handle statistics automatically, so check before adding a job.
  Integrity checks (`DBCC CHECKDB` or the managed equivalent) belong on a schedule.
- MySQL: analyze tables for statistics and watch fragmentation after heavy deletes.
- MongoDB: watch index size against memory and use compaction guidance from current documentation.
- Cosmos DB: no vacuum.
  Review indexing policy, TTL and throughput settings on a schedule.
- Neo4j: check store consistency and page cache sizing against current documentation.

Run maintenance in a window with a rollback plan and a way to pause it.
Record what ran and what changed.

## Patching and upgrades

- Know the engine version, its support end date (check current documentation) and the upgrade path.
- Rehearse a major upgrade on a restored copy first.
- A managed service pushes maintenance on a schedule.
  Set the window and confirm the application survives a restart.

## Runbook entries from this area

For each signal write detection, first check, likely causes, safe actions, who to escalate to and how to confirm recovery.
