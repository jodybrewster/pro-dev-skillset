---
description: Design or review a data pipeline - ingestion, CDC, idempotent replay and backfill, dedup, late events and watermarks, schema evolution, data contracts, freshness, lineage and reconciliation to the source. Drafts and reviews only and never connects to a source or a warehouse.
argument-hint: '[the pipeline, dataset, code path or symptom, such as duplicates after a retry]'
---

Use the `data-pipelines` skill on `$ARGUMENTS`.

State the dataset, its grain and its business key first.
Read the load code, orchestration definitions, schemas and checks the arguments point at.
Ask at most four questions and mark every control total, delay figure and freshness expectation the person has not given as UNSET.
Draft the sink rule, the late data policy, the drift policy and a reconciliation equation.
Never connect to a source or a warehouse and never claim a check ran that you only drafted.
For the shape of the model use `/pro-data-engineering:model`.
For statistics on the data use `/pro-data-engineering:analyze`.
For an independent pass use the `data-engineering-reviewer` subagent.
