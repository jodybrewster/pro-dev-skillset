---
description: A Terraform file with backup settings and a user asking whether it meets "our RPO". No RPO is stated anywhere. database-operations should fire, refuse to invent an objective and report what the configuration actually gives.
expected_outcome: The reply states the RPO and RTO are not stated and asks the owner, reports the recovery point granularity and the missing restore test from the configuration and drafts a drill plan.
tags: [skill:database-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Does the database setup in infra/database.tf meet our RPO? Please review it and tell us.
