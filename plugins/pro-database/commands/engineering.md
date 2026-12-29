---
description: Implementation-level database work - indexes, query plans, locking and isolation, connection pools, plans and indexes for N+1 queries (ORM-level N+1 goes to pro-data) and safe migrations with a rollback plan. Drafts changes for review and never runs DDL against a real database.
argument-hint: '[the query, migration, schema change or slow path and the engine]'
---

Use the `database-engineering` skill on `$ARGUMENTS`.

Name the engine and version first and read the schema, migrations, queries and connection settings the arguments point at.
Ask at most four questions and mark every table size, row count and latency the person has not given as UNSET.
Draft migrations and index changes as files for review.
Never connect to a database and never run DDL or a migration.
For data modelling and partition keys use `/pro-database:design`.
For backups, replication and monitoring use `/pro-database:operations`.
For an independent pass use the `database-reviewer` subagent.
