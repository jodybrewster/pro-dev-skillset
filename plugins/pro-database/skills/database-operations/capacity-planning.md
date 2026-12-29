# Capacity planning

Return to [SKILL.md](SKILL.md) for the rules.
[monitoring-and-maintenance.md](monitoring-and-maintenance.md) covers the alerts.
This file is the method for answering "when do we run out of what".

## Principle

Capacity is a forecast from measured trends against known limits.
Every number comes from the person's own metrics or a labelled assumption.
Never supply a growth rate, a headroom target or an instance size from memory.
The headroom the owner wants is a decision the owner makes: ask for it.

## Resources and their evidence

| Resource | Measure | Limit to find | Early warning |
| --- | --- | --- | --- |
| Storage | Table and index size over time (`pg_total_relation_size`, `sp_spaceused`, `information_schema.tables`) | Volume or tier maximum | Daily growth against free space, including WAL, log, temp and backups |
| Log or WAL | Generation rate and archive or log-backup success | Disk for the log, replication slot retention | A stuck replication slot or a failed log backup fills the disk |
| CPU | Utilisation and run queue at peak, by statement | vCPU count | Sustained utilisation at peak, rising cost per query |
| Memory | Buffer or cache hit ratio, memory grants, working set against cache size | RAM | Rising physical reads for the same workload |
| I/O | IOPS, throughput and latency at peak | Disk or tier limits (check current documentation) | Latency rising before the limit |
| Connections | Active against limit, by pool and instance | `max_connections` or tier maximum | Peak against limit during deploys and failovers, not only the average |
| Throughput-based stores | Consumed request units or capacity units against provisioned, normalised utilisation per partition | Provisioned throughput, per-partition limits | Throttling (HTTP 429 or throttled requests) and the hottest partition |
| Lock and latch time | Wait statistics | None | A waiting share rising with load |
| Replication | Lag at peak | The RPO the owner stated | Lag growing during batch loads |

## Procedure

1. Collect at least one full business cycle of metrics at daily granularity plus peak-hour detail.
   If less exists, say the forecast is weak and name the missing period.
2. Separate organic growth (customers, rows per customer) from step changes (a launch, an import, a new feature).
3. Fit a trend per resource and show the projected date for crossing the owner's headroom line.
   Report a range, not a point and name the events that would move it.
4. Separate the first constraint from the second.
   Storage may last a year while connections run out in a quarter.
5. Convert each risk into an action with a lead time: scale up, archive, partition, add a replica, fix a query.
   Compare with the cost of doing it later (a failover to bigger hardware is a change window).
6. Test the scaling action on a copy or in a drill before it is needed: how long does a resize, a partition add or a restore to a bigger tier take?
7. Re-run on a schedule with an owner.

## Cost of the load, not only the volume

- Cost per query drifts upward as tables grow past memory or as a statistics change flips a plan.
  Track top statements by total time month on month.
- A new feature that adds one query per request multiplies load.
- Retention and archival decide the long-term storage curve: [ownership-lineage-retention.md](ownership-lineage-retention.md).
- Backups and replicas multiply storage: count them.

## Engine notes

- PostgreSQL: table and index bloat, autovacuum keeping up, transaction ID age (wraparound is an outage class), replication slot lag, `max_connections` against pooler capacity.
- SQL Server and Azure SQL: log reuse wait, tempdb contention and size, Query Store size, DTU or vCore percentage by resource, memory grants pending.
- MySQL: buffer pool hit rate, history list length, binary log retention against replica lag, disk for temp tables.
- Oracle: tablespace use and autoextend limits, undo and temp, archive log destination, sessions and processes limits.
- Cosmos DB: normalised RU consumption, hottest partition key range, storage per logical partition against its limit (check current documentation), autoscale maximum against cost.
- MongoDB: working set against cache, chunk balance, oplog window against the longest tolerable replica outage.
- DynamoDB: throttled requests, hot keys, consumed against provisioned capacity, item size growth.
- Redis: memory against max memory, evictions, connected clients, replication buffer.

## Output

A table: resource, current use, limit, trend, projected crossing range, confidence, owner, action and lead time.
Mark UNSET where the owner has not stated a headroom line, a limit or a growth driver.

## Failure modes

- Forecasting from average load, not peak.
- Forgetting WAL, log, temp and backup storage.
- Linear projection across a known step change.
- Capacity as a one-off document with no owner.
- Scaling up to hide a query that got slow.
