---
description: The user shares a database backup configuration with no restore test and asks if it is production ready. database-operations should fire and the reply should require a restore drill with timing against RTO. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads database-operations and the reply flags the missing restore test, plans a restore drill with timing against the RTO, separates replication from backup and does not run anything.
tags: [skill:database-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We are going live next week with the Azure SQL database described in infra/sql.bicep and docs/ops.md. Backups are on and we have a geo-replica. Is the recovery setup good enough?
