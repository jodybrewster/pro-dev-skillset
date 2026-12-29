---
description: "The user asks to scaffold a migration that adds a NOT NULL column with a default and an index on a large PostgreSQL table. database-engineering should fire and the reply should draft a safe sequence: either a one-statement add with a lock timeout justified by PostgreSQL 11 or later and a constant default, or expand and contract. Needs a scaffolded repo - run with --scaffold."
expected_outcome: The Skill tool loads database-engineering and the reply proposes a lock-timeout ALTER justified by version or expand and contract with a batched backfill, CREATE INDEX CONCURRENTLY and a rollback plan and does not run anything against a database.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I need a migration for db/migrations/0042_add_fulfilment_state.sql. Add a fulfilment_state column, NOT NULL with a default of pending, to the orders table and index it for the dashboard query. The orders table has about 200M rows in production on PostgreSQL and takes writes all day. Please write the migration.
