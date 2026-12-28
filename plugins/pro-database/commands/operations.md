---
description: Operational review and administration planning for a database - backups and restore drills, point-in-time restore, replication and failover, monitoring, capacity, maintenance, access and retention. Read-only; produces a review and a runbook draft.
argument-hint: '[the database or service, the engine and the recovery targets if known]'
---

Use the `database-operations` skill on `$ARGUMENTS`.

Name the engine, the hosting model and the recovery targets first.
Read the infrastructure definitions, backup and replication settings, alert rules and runbooks the arguments point at.
Ask at most four questions and mark every RTO, RPO and size the person has not given as UNSET.
This is read-only: never change production and never run a restore.
Produce the review and a runbook draft.
For legal holds and retention law use the software-counsel skill.
For schema changes use `/pro-database:engineering`.
For an independent pass use the `database-reviewer` subagent.
