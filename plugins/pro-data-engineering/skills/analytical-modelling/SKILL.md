---
name: analytical-modelling
description: Use for the shape of analytical data - "design the warehouse or lakehouse model", "what is the grain", "star schema", "fact and dimension tables", "slowly changing dimension", "SCD type 2", "revenue is double what finance says", "many-to-many in the report", "semantic model", "define the measure", "Power BI relationships", "DAX measure", "incremental refresh", "row-level security in Power BI", "Fabric lakehouse or warehouse", "Synapse", "Azure Data Factory to Power BI" - for design and review of dimensional models, semantic layers, measures, refresh and access boundaries. Drafts and reviews only and never opens a workspace or a warehouse. Not for the load logic, replay, late data or reconciliation of the pipeline (data-pipelines), statistics (applied-data-analysis), engine internals, query plans or indexes (pro-database), ORM schemas (pro-data) or chart styling.
---

# Analytical modelling

## Overview

An analytical model answers questions about the business at a stated grain with measures that mean one thing.
Most wrong numbers come from three faults: an undeclared grain, a join that multiplies rows and a dimension attribute taken from the wrong moment.
This skill designs and reviews the model from the grain upward and ties it to the semantic layer where people read it.
It never connects to a warehouse, a Fabric workspace or a Power BI tenant.
It drafts models, measure definitions and review findings.

## When to use

- A new fact or dimension must be modelled.
- A report total does not match finance or the source.
- A dimension attribute changes over time and reports need history.
- A measure is defined in several places with different answers.
- A semantic model needs relationships, measures, refresh or an access boundary.
- A team is choosing among a warehouse, a lakehouse and a semantic layer and needs the trade-offs.

## When to stay quiet

- The question is how to load, replay, dedupe or reconcile data.
  Use `data-pipelines`.
- The question is whether a result is statistically sound.
  Use `applied-data-analysis`.
- The problem is a slow query, an index or a migration on a database.
  Use pro-database.
- The task is an ORM schema or application persistence.
  Use pro-data.
- The task is chart design, colour or dashboard layout.
- The task is a predictive model or its features.
  Use pro-ml.

## Evidence collection

Collect these and mark UNSET what is missing.

- The business questions the model must answer and who asks them.
- The grain of each fact in one sentence: one row per what.
- The source tables and their keys.
- Which dimension attributes change and whether any report needs the value at the time of the event.
- The existing measure definitions with their owners and the numbers they should match.
- The access rules: who may see which rows, stated by the owner.
- The platform in use and its mode (import, DirectQuery, Direct Lake, a SQL endpoint) when relevant.
  Check current documentation for limits, features and modes.
  Never write a capacity limit, a price or a service level from memory.

## Decision criteria

| Question | Decide | Depth |
| --- | --- | --- |
| Grain, fact types, keys, bridges, fan-out | Declare the grain first, then the dimensions | [grain-and-dimensional-models.md](grain-and-dimensional-models.md) |
| An attribute changes over time | Type 1, type 2 or keep the history elsewhere | [slowly-changing-dimensions.md](slowly-changing-dimensions.md) |
| A measure and where it lives | Additive, ratio, distinct count, one definition | [semantic-models-and-measures.md](semantic-models-and-measures.md) |
| Power BI relationships, refresh, RLS | Star shape, single direction filters, role on a dimension | [powerbi-semantic-model.md](powerbi-semantic-model.md) |
| Azure Data Factory, Fabric or Synapse specifics | Optional vendor depth with sources | [vendor-depth-azure-fabric.md](vendor-depth-azure-fabric.md) |
| One pipeline traced end to end | Source file to semantic model with the same numbers | [worked-trace-adf-fabric-powerbi.md](worked-trace-adf-fabric-powerbi.md) |

Rules that hold across areas:

- Declare the grain before choosing a single column.
  A fact table loads rows at one consistent grain.
- A join from a fact to anything that can have several matches is a fan-out until shown otherwise.
  Allocate with weights that sum to one or move to a grain where the match is single.
- A dimension attribute is resolved as of the event unless the report asks for the current value on purpose.
- A measure is defined once, in the semantic layer and tested against a source total.
- A ratio is a ratio of sums.
  A distinct count is not additive across groups.
- An access boundary filters before any measure runs, on a dimension and follows every relationship path.

## Steps

1. State the questions and the grain of each fact.
2. List the dimensions that describe that grain and their keys.
3. Decide the history of each changing attribute.
4. Find every many-to-many path and decide the allocation or the grain change.
5. Define each measure once with its additivity.
6. Define the relationships and the filter direction.
7. Write the access boundary on a dimension and the test for it.
8. Write the reconciliation of each headline measure to the source, at the grain and at the slices.
9. Name what a vendor-depth detail would change and mark what you could not verify.

## Output

The grain statement and the model sketch (tables, keys, relationships), the history decisions, the measure list with additivity, the access boundary and its test, the reconciliation plan and the UNSET inputs with the person who can answer each.

## Handoffs

| Question | Owner |
| --- | --- |
| Load, replay, late data and quality checks | `data-pipelines` |
| Statistics, experiment design, causal claims | `applied-data-analysis` |
| Engine internals, plans, indexes, migrations | pro-database |
| ORM and application persistence | pro-data |
| Features and leakage for a predictive model | pro-ml |
| Cloud landing zone, identity and network | pro-azure |

When the upstream dbt agent skills are installed (optional, installed through `/pro-data-engineering:install` or `/pro-core:pro-dev install`), use them for the dbt semantic layer files and model versions.
The judgement about grain, history and additivity stays here.
