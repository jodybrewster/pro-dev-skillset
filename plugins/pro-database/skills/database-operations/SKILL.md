---
name: database-operations
description: Use for operational review and administration planning of a database - "backup strategy", "restore test", "restore drill", "point-in-time restore", "RTO", "RPO", "geo-replication", "failover", "read replica lag", "high availability", "database monitoring", "slow query log", "wait stats", "storage growth", "429 throttling", "vacuum", "statistics maintenance", "least privilege database user", "data retention", "who owns this table", "runbook" - on SQL Server, Azure SQL, PostgreSQL, MySQL, Cosmos DB, MongoDB and Neo4j. Read-only: it reviews and drafts a runbook and never changes production or runs a restore. Not for choosing a database or data modelling (database-design), not for indexes, plans, locking or migrations (database-engineering), not for legal advice on retention or holds (software-counsel) and not for general system design (pro-architecture).
---

# Database operations

## Overview

This skill reviews how a database is kept alive, recoverable, observable and governed.
It reads configuration, infrastructure definitions and runbooks and returns a review with ranked gaps and a runbook draft.
It is read-only.
It never changes production, never triggers a restore or failover and never connects to a live system.

## When to use

- A service is going to production and nobody has written down how it recovers.
- A backup exists and nobody has restored it.
- A team asks what RTO and RPO their setup really gives.
- A replica, failover group or multi-region setup needs a review.
- An incident showed the alerts were missing or noisy.
- Access to the database is shared or broad.
- Nobody can say who owns a table or when its data is deleted.

## When to stay quiet

- The question is which database to use or how to model data.
  Use `database-design`.
- The question is a slow query, an index, a lock or a migration.
  Use `database-engineering`.
- The question is what the law requires for retention or a legal hold.
  Hand it to software-counsel by name and keep only the technical side here.
- The task is a UI change, a regex or a one-line query.
- The request is whole-system resilience across services.
  Use pro-architecture.

## Evidence collection

Collect facts before judging.
Record each with its file, setting name or source.

- Engine, version, hosting model (managed service, virtual machine, container) and tier.
- Backup settings: type, frequency, retention, location, encryption, who can delete backups.
- The last restore test: date, who ran it, how long it took and what was checked.
  No record means no test.
- Stated RTO and RPO and who agreed them.
  When none is stated, mark them UNSET and treat that as the first finding.
- Replication and failover topology: sync or async, regions, how failover is triggered, who triggers it.
- Alerts, dashboards and on-call: what pages a human.
- Database users, roles and who holds admin.
- The owner and retention rule of each table or container.

Never invent recovery times, lag figures, prices or limits.
Where a limit matters, say "check current documentation" and name the service.

## Decision criteria

| Area | Decide | Depth |
| --- | --- | --- |
| Backup and restore | Strategy, retention, drills with timing against RTO | [backup-and-restore.md](backup-and-restore.md) |
| Replication and HA | Sync or async, failover path, region model | [replication-and-ha.md](replication-and-ha.md) |
| Monitoring and maintenance | Alerts, growth, vacuum and statistics | [monitoring-and-maintenance.md](monitoring-and-maintenance.md) |
| Ownership and retention | Owner, lineage, deletion, archival, holds | [ownership-lineage-retention.md](ownership-lineage-retention.md) |
| Capacity | Growth, headroom, first constraint, lead time | [capacity-planning.md](capacity-planning.md) |
| Security and audit | Least privilege, encryption, audit scope | [security-and-auditing.md](security-and-auditing.md) |
| Drills | Restore and failover drill protocol and reporting | [failover-and-restore-drills.md](failover-and-restore-drills.md) |
| Whole review | Checklist with evidence per line | [review-checklist.md](review-checklist.md) |

Rules that hold across areas:

- A backup is unproven until it has been restored.
  Evidence of a restore is a dated record with the time taken.
- RTO and RPO are numbers someone chose.
  Measured restore time and replication lag are compared to them and the gap is a finding.
- Replication is availability, not backup.
  A bad delete replicates to every copy.
- Every alert maps to an action in a runbook.
- Database users get the least privilege their job needs and a person or service has one identity.
- Every table or container has a named owner and a retention rule.

## Example: Azure SQL with geo-replication and no restore drill

Setup: an Azure SQL database with an active geo-replica in a second region and automated backups.
No restore has ever been run.

1. Record what exists: tier, backup retention, geo-replication or failover group settings, who is on call.
2. Compare to targets: RTO and RPO are UNSET, so the first action is to get the owner to state them.
3. Split the risks.
   Geo-replication covers a regional outage and says nothing about a bad `DELETE` or a bad deploy, which replicate.
   Only a point-in-time restore covers those.
4. Plan the restore drill: restore to a new database to a chosen point before a known change, time it from request to first successful query, run row-count and checksum checks on key tables and record the result.
   Do it in a non-production resource group and delete the restored copy after.
5. Plan a failover drill in a non-production or approved window, timing how long applications take to reconnect.
6. Compare measured times to RTO and RPO and file gaps.

Finding for the review: "No restore drill has been run (Blocker for a system with a stated RTO, Major otherwise)".
Verification: the drill record exists with date, duration and checks and the measured time sits inside the RTO or a gap is filed.
The step list is in [backup-and-restore.md](backup-and-restore.md).

## Difficult case: the owner left and the data is unowned

A table holds customer exports.
Its writer service was retired and the team that made it was disbanded.
Nobody can say whether the data can be deleted.
Do not delete and do not assume.
Find readers through query logs and grants, find the last write, name an interim owner from the team that holds the grants and set a review date.
Any question about legal duties on the data goes to software-counsel.
Record the decision and the date so the next person does not repeat the search.

## Failure modes of this skill

- Counting a replica as a backup.
- Reporting a backup as healthy because the job succeeded, with no restore.
- Quoting an RTO or an RPO the team never set.
- Giving legal conclusions about retention or holds.
- Alerts with no owner and no runbook step.
- Treating the review as a one-off instead of a drill schedule.
- Running a restore, failover or any change against a live system instead of drafting it.

## Output

Write a review with these sections: system and targets (RTO and RPO, marking UNSET), evidence, gaps ranked Blocker, Major and Minor with the scenario for each, drill plan, monitoring gaps, access and ownership gaps and open questions.
Then a runbook draft: detection, who decides, the steps, the verification and the communication path for each failure the system can have.

## Verification

- Every gap cites a setting, a file or a missing record.
- Every claim about recovery names the drill or the measurement behind it, or is marked UNSET.
- The runbook has an owner and a drill date for every scenario.
- Legal questions are handed to software-counsel and not answered here.
- Nothing was changed or restored by this skill.
- Offer an independent pass with the `database-reviewer` subagent when schema or migration risk shows up.
