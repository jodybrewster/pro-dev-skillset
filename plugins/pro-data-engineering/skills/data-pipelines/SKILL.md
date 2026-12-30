---
name: data-pipelines
description: Use for moving and trusting data between systems - "duplicate orders in the warehouse", "numbers don't match the source", "idempotent reload", "safe backfill", "late-arriving data", "watermark", "dedup events", "CDC", "ETL or ELT", "batch or streaming", "schema drift broke the load", "data contract", "freshness", "lineage", "reconcile the report to the source", "data quality checks", "dbt tests", "Great Expectations", "Azure Data Factory pipeline" - for ingestion, transformation and reload design or review. Drafts and reviews only and never connects to a source or a warehouse. Not for the shape of the warehouse model, grain or measures (analytical-modelling), statistics (applied-data-analysis), query plans, indexes or migrations of an application database (pro-database), ORM code (pro-data) or ML features and leakage (pro-ml).
---

# Data pipelines

## Overview

A pipeline is trusted when it can be run twice, run late and run after a partial failure and still produce the same answer and when something independent of the pipeline says the answer matches the source.
This skill designs and reviews that behaviour.
It never connects to a source, a warehouse or a pipeline service.
It drafts designs, load logic, checks and a reconciliation plan for a person to run.

## When to use

- Numbers in a report or table do not match the source system.
- Duplicates appear after a retry, a rerun or a backfill.
- A pipeline must be reloaded, replayed or backfilled and nobody is sure it is safe.
- Events arrive late, out of order or twice.
- A source schema changed and a load broke or silently dropped a column.
- Someone must choose batch or streaming, a CDC method or ETL versus ELT.
- A data contract, a freshness expectation or a lineage question needs an owner and a check.

## When to stay quiet

- The question is the shape of the analytical model: grain, dimensions, slowly changing attributes, measures or a semantic model.
  Use `analytical-modelling`.
- The question is whether a number is statistically meaningful, how to sample or how to design an experiment.
  Use `applied-data-analysis`.
- The problem is one slow query, an index, a lock or a migration on an application database.
  Use pro-database.
- The problem is an ORM call, an N+1 in application code or Prisma and Drizzle schema syntax.
  Use pro-data.
- The problem is features for a model, label leakage or training and serving skew.
  Use pro-ml.
- The task is a chart colour or a dashboard layout.

## Evidence collection

Do not tune from names.
Collect these first and mark each one UNSET when the person has not given it.

- The source system, how change is exposed (log, change column, snapshot only) and whether deletes are visible.
- The grain and the business key of each dataset: one row per what.
- What a retry, a rerun and a backfill do today and which steps are not repeatable.
- The clock each timestamp comes from: event time, processing time or ingestion time.
- How late data is meant to be handled and who owns that decision.
- A control total from the source for the same scope: row count and one amount column.
- The expectation for freshness and for correctness as the owner states it.
  Never write a service level, a latency figure or a cost that the owner has not given.

When the evidence cannot separate two causes, name what it cannot show and ask for the one artefact that would.
A common case is "duplicates in the warehouse" where the fact table is unique and the duplication appears only in a join: check the grain of the fact and the join path before blaming ingestion.
A retry in a log is not proof that a retry caused the duplicate.

## Decision criteria

| Question | Decide | Depth |
| --- | --- | --- |
| Batch or streaming, CDC method, full or incremental, ETL or ELT | Latency the owner needs, change visibility, cost of a miss | [ingestion-and-replay.md](ingestion-and-replay.md) |
| Rerun, replay or backfill safety | Idempotent sink, load identity, dedup key, version rule | [ingestion-and-replay.md](ingestion-and-replay.md) |
| Late, out-of-order or too-late events | Event time versus processing time, watermark, lateness policy, restatement | [late-events-and-watermarks.md](late-events-and-watermarks.md) |
| Source schema change | Additive versus breaking, drift policy, contract, versioning | [schema-evolution-and-contracts.md](schema-evolution-and-contracts.md) |
| Does the output match the source | Independent control totals, three-way equation, slice checks | [quality-lineage-freshness-reconciliation.md](quality-lineage-freshness-reconciliation.md) |
| Which quality checks and where | Source, staging and mart checks, block versus warn | [quality-lineage-freshness-reconciliation.md](quality-lineage-freshness-reconciliation.md) |
| Freshness and lineage | What is measured, who is told, impact analysis | [quality-lineage-freshness-reconciliation.md](quality-lineage-freshness-reconciliation.md) |

Rules that hold across areas:

- Exactly-once delivery is at-least-once delivery plus an idempotent sink.
  Design the sink first.
- A rerun that cannot be proven to leave the target unchanged is not a rerun.
  Prove it with a second run and a comparison of the target.
- Nothing is dropped without a record.
  A row that fails a rule goes to a quarantine with its reason and the batch that carried it.
- A reconciliation that shares code with the loader proves nothing.
  Compute the control total from the source through a different path.
- A total can match while every slice is wrong.
  Reconcile at the grain of the report and at the slices people read.

## Steps

1. State the dataset, its grain and its business key in one line each.
2. Walk the evidence list and mark what is UNSET.
3. Pick the sink behaviour first: upsert on the business key with a version rule, partition overwrite or append with a load identity.
4. Decide late data: allowed lateness, quarantine, restatement of closed periods and who is told.
5. Decide schema drift behaviour per dataset: fail, quarantine or evolve.
6. Write the reconciliation: source control total, quarantine total, warehouse total and the equation that ties them.
7. Run the replay test in your head and then on paper: load twice, load in the wrong order, lose the load log.
   Each should leave the target unchanged.
8. Hand off what is not this skill's.

## Output

A short design or review with: the grain and key, the sink rule, the late data policy, the drift policy, the reconciliation equation, the checks and where they run and the list of UNSET inputs with the person who can answer each.
Executable detail for a worked example sits in the marketplace repo under `tests/fixtures/data-engineering/` (a pure JavaScript pipeline with tests) and is narrated in `analytical-modelling/worked-trace-adf-fabric-powerbi.md`.

## Handoffs

| Question | Owner |
| --- | --- |
| Query plans, indexes, locks, migrations, backups of the source or target database | pro-database |
| ORM and application persistence | pro-data |
| Features, leakage, training and serving skew, model monitoring | pro-ml |
| Statistics and inference on the data once it is trustworthy | `applied-data-analysis` |
| Grain, dimensions and measures of the model the pipeline feeds | `analytical-modelling` |
| Cloud landing zone, identity and network for the platform | pro-azure |

When the upstream dbt agent skills are installed (optional, installed through `/pro-data-engineering:install` or `/pro-core:pro-dev install`), use them for dbt project mechanics: modelling with `ref` and `source`, data tests, unit tests, the semantic layer and model versions with mesh.
The row does not install the skills for running dbt commands, the dbt MCP server, documentation upkeep or migrations.
This skill still owns the questions of idempotency, late data and reconciliation.
