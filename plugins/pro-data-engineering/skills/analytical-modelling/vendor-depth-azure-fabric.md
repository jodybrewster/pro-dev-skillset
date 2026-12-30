# Vendor depth: Azure Data Factory, Fabric and Synapse

Optional reference.
Use it when the platform is named.
Read it after the vendor-neutral references, never instead of them.
Source URLs and what was read are in `sources.md`.
For identity, networking and landing zone questions use pro-azure.
For engine internals of the databases involved use pro-database.

## Azure Data Factory

Orchestration and movement.

- Incremental loading patterns documented by Microsoft: a watermark column in a source database, change tracking in SQL Server and Azure SQL and a copy of new and changed files by last modified date.
  The first two give a delta between an old and a new watermark; neither sees a hard delete unless the source offers it.
  Match the pattern to the change method table in `data-pipelines/ingestion-and-replay.md`.
- The copy activity into Azure SQL Database has a write behavior of insert or upsert, with key columns for upsert.
  An upsert sink is the idempotent sink of the pipeline reference.
  Insert by default means a rerun duplicates rows unless something else prevents it.
  Check each connector's page for its own write behaviors.
- Tumbling window triggers fire for fixed, non-overlapping windows and can retry, depend on other triggers or on themselves and fire for windows in the past.
  The retry count defaults to 0 and needs setting on purpose.
  A max concurrency setting limits simultaneous window runs, which is how a backfill avoids hitting the source with every window at once.
  Pass the window start and end to the pipeline as parameters so the pipeline reads a window and not the clock; that is what makes a rerun repeat the same window.
- Mapping data flows run Spark-based transformations without code.
  Dedup, upsert and alter-row logic are there. The semantics of each transformation need to be read in the current documentation before relying on them.
  UNVERIFIED: transformation details.
- CI and CD use ARM or linked templates; the Learn page on CI and CD covers hotfix and pre- and post-deployment scripts.

## Fabric

- A lakehouse stores tables as Delta tables over OneLake.
  A warehouse is a T-SQL engine over Delta in OneLake.
  Both can serve a star schema; choose by the team's skills and the workloads and check current documentation for feature differences.
- A copy job in Fabric offers a simple way to load data without building a pipeline.
- A Direct Lake semantic model reads Delta tables in OneLake; see the Power BI reference for refresh and security behaviour.
- Table maintenance (compaction, V-Order, optimise-write settings) affects Direct Lake performance.
  Learn's lakehouse page notes that new workspaces have some of these off by default; check the current default and the runtime version before predicting performance.
- Delta merge semantics for an idempotent upsert: UNVERIFIED here.
  Read the Delta Lake merge documentation, including its handling of several source rows matching one target row.

## Synapse

- Synapse pipelines share concepts with Data Factory.
  Microsoft's incremental copy tutorials apply to both.
- The product-specific questions (dedicated pools, serverless SQL, Spark pools) are outside what was verified.
  Read the current Synapse documentation and the Microsoft guidance on the migration path to Fabric before recommending a design.
  UNVERIFIED: any statement about Synapse roadmap or retirement.

## Databricks and dbt

- Databricks documents Spark Declarative Pipelines with Auto CDC, Auto Loader and expectations for data quality.
  The upstream agent skills carry the syntax; this plugin supplies the judgement about idempotency, late data and reconciliation.
- dbt: models, tests, unit tests, model versions and the semantic layer.
  The upstream dbt agent skills are the better source for project mechanics.
  They are the opt-in `dbt-agent-skills` row in `plugins/pro-core/registry/engines.json`, installed with `/pro-data-engineering:install`.

## What to do when the platform detail matters

1. Name the product and the mode.
2. Read the current documentation page for the feature.
3. Quote the setting, not a remembered default.
4. Write UNVERIFIED next to anything you could not read.
5. Never state a price, a quota or a service level from memory.
