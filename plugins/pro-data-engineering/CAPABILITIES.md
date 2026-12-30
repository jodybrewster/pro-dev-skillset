# pro-data-engineering capability map

Not loaded by any skill automatically.
This file states what an experienced data engineer, analytics engineer and applied analyst is responsible for, where this plugin covers it and what is missing.
"Demonstrated" stays "not yet" until a live eval run is recorded.
Static checks, routing and the local fixture tests do not count.

## Scope

A senior practitioner in this field moves data between systems so that it can be replayed and reconciled, models it at a declared grain with measures that mean one thing, controls who sees which rows and says what an analysis can and cannot support.
The plugin drafts and reviews.
It never connects to a source, a warehouse, a pipeline service or a workspace and never states a service level, price, capacity limit or compliance conclusion that the owner has not given.

## Core responsibilities

1. Ingestion design: batch or streaming, change capture, full or incremental.
2. Idempotent loads, safe replay and backfill.
3. Deduplication and version handling.
4. Late and out-of-order data, watermarks, quarantine and restatement.
5. Schema evolution and data contracts.
6. Data quality checks, freshness and lineage.
7. Reconciliation of outputs to the source.
8. Dimensional modelling: grain, facts, dimensions, bridges.
9. History of changing attributes.
10. Semantic models, measures and relationships.
11. Refresh strategy and access boundaries.
12. Profiling, missingness and sampling bias.
13. Uncertainty, experiment design and causal limits.

## Specialist disciplines

- Dimensional modelling in the Kimball tradition, including bridge allocation.
- Power BI semantic models: relationships, measures, refresh modes, incremental refresh, row-level security.
- Azure Data Factory orchestration patterns, Fabric lakehouse and warehouse, Synapse pipelines (vendor-depth reference).
- dbt and Great Expectations as tools for the checks (upstream skills are optional).
- Experiment design: unit of randomisation, interference, sample ratio mismatch.

## Advanced workflows

- Proving a load safe: the same batch twice, batches in reverse order, the load log lost.
- Closing the reconciliation equation: source total equals warehouse total plus quarantined total, per scope and per slice.
- Finding a fan-out from the ratio of report to source.
- Restating a closed period with an as-of time.
- Mapping one pipeline from files to a semantic model with the same numbers at each stage.

## Supporting tools

Local: `tests/fixtures/data-engineering/pipeline/` is a pure JavaScript fixture with a loader, a measure layer, a reconciliation and an access boundary, run by `tests/unit/data-engineering.test.mjs`.
The `data-engineering-reviewer` agent gives a fresh-context review.
Optional upstream: dbt Labs agent skills, the opt-in `dbt-agent-skills` registry row, installed with `/pro-data-engineering:install` or `/pro-core:pro-dev install`.

## Authoritative references

Listed with URLs in each skill's `sources.md`: Microsoft Learn for Azure Data Factory, Fabric and Power BI; Kimball and Ross; Kohavi and others on controlled experiments; Hernan and Robins on causal inference; Little and Rubin on missing data.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Batch versus streaming and CDC choice | data-pipelines `ingestion-and-replay.md` | shipped | none | not yet |
| Idempotent load, dedup and version rule | data-pipelines `ingestion-and-replay.md` | shipped | fixture tests (local) | not yet |
| Safe replay and backfill | data-pipelines `ingestion-and-replay.md` | shipped | fixture tests (local) | not yet |
| Late events, watermark, quarantine, restatement | data-pipelines `late-events-and-watermarks.md` | shipped | fixture tests (local) | not yet |
| Schema evolution and contracts | data-pipelines `schema-evolution-and-contracts.md` | shipped | none | not yet |
| Quality checks, freshness, lineage | data-pipelines `quality-lineage-freshness-reconciliation.md` | shipped | none | not yet |
| Reconciliation to source | data-pipelines `quality-lineage-freshness-reconciliation.md` | shipped | data-pipelines-fanout-not-ingestion; fixture tests (local) | not yet |
| Grain, facts, dimensions, fan-out | analytical-modelling `grain-and-dimensional-models.md` | shipped | data-pipelines-fanout-not-ingestion | not yet |
| Slowly changing dimensions | analytical-modelling `slowly-changing-dimensions.md` | shipped | fixture tests (local) | not yet |
| Measures and semantic layer | analytical-modelling `semantic-models-and-measures.md` | shipped | analytical-modelling-clean-star-control | not yet |
| Power BI relationships, refresh, RLS | analytical-modelling `powerbi-semantic-model.md` | shipped | analytical-modelling-clean-star-control | not yet |
| ADF, Fabric, Synapse mapping | analytical-modelling `vendor-depth-azure-fabric.md`, `worked-trace-adf-fabric-powerbi.md` | shipped | none | not yet |
| Profiling and missingness | applied-data-analysis `profiling-and-missingness.md` | shipped | none | not yet |
| Sampling bias, distributions, aggregation | applied-data-analysis `sampling-and-distributions.md` | shipped | none | not yet |
| Intervals, power, many looks | applied-data-analysis `uncertainty-and-inference.md` | shipped | applied-data-analysis-session-randomised-uncertain | not yet |
| Experimental design and interference | applied-data-analysis `experimental-design.md` | shipped | applied-data-analysis-session-randomised-uncertain | not yet |
| Causal limits and handoffs | applied-data-analysis `causal-limits-and-handoffs.md` | shipped | none | not yet |
| Staying quiet on predictive ML | skill descriptions and handoff tables | shipped | applied-data-analysis-stays-quiet | not yet |
| Predictive models and leakage | pro-ml | out of scope | applied-data-analysis-stays-quiet | not yet |
| Campaign economics and marketing tests | pro-marketing | out of scope | none | not yet |
| Engine internals, plans, indexes, migrations | pro-database | out of scope | none | not yet |
| ORM and application persistence | pro-data | out of scope | none | not yet |
| Cloud landing zone and identity | pro-azure | out of scope | none | not yet |
| Streaming engine internals (Kafka, Flink, Spark Structured Streaming) | none beyond the vendor-neutral references | gap | none | not yet |
| Orchestrator specifics (Airflow, Dagster, Prefect) | none | gap | none | not yet |
| Databricks and Snowflake specifics | none; upstream skills or documentation | gap | none | not yet |
| Live platform verification of the mapping | none by design: the plugin never connects | gap | none | not yet |

Counts: 18 shipped, 5 out of scope, 4 gap, 1 optional upstream (dbt agent skills, opt-in registry row).

## Ranked gaps

1. Live-run evidence: no case has a recorded live run and every "demonstrated" cell is "not yet".
   Closing it needs the maintainer to approve a paid eval run for this plugin.
2. Streaming reference: a short file on state, checkpoints and exactly-once sinks with a fixture that replays from a checkpoint.
3. Orchestrator reference: backfill semantics and sensors in one named orchestrator, with sources.
4. Service verification: a checklist of what must be proven in a real workspace (merge duplicates, trigger window parameters, refresh coverage, role application) written as a runnable plan for a person with access.
5. Evals for schema contracts, freshness and the profiling reference: three cases.
