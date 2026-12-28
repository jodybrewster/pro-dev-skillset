---
description: Choose a database and model the data from access patterns - engine selection, keys, partitioning, consistency, tenant isolation, relationships, evolution and retention, including the keep-one-store option.
argument-hint: '[the system or repository, the data involved and the workload or constraints]'
---

Use the `database-design` skill on `$ARGUMENTS`.

State the data problem in one sentence and read the schemas, migrations, ORM models and infrastructure files the arguments point at.
Ask at most four questions and mark every figure the person has not given as UNSET.
List the access patterns before naming an engine.
Compare options including the existing store alone and recommend one with reasons and the criteria that would change the answer.
Record costly choices with `/pro-ai-sdlc:adr` (or `/pro-ai-sdlc-egm:adr`) when one of those is installed, otherwise as a decision section in the output.
For system-wide design use `/pro-architecture:solution`.
