# Sources

Checked 2026-12-29.
Candidates were inspected by reading their tree, their licence and the head of each relevant `SKILL.md` through `gh api`.
Nothing was installed and nothing was copied: this skill is original text with no `LICENSE` and no forked footer.
Figures and platform defaults in the references are marked "check current documentation".
Items marked UNVERIFIED were written from general knowledge and the next editor should confirm them.

## Candidate skill sources

| Candidate | Licence | Last commit read | Decision | Reason |
| --- | --- | --- | --- | --- |
| dbt-labs/dbt-agent-skills (`skills/dbt/skills`: using-dbt-for-analytics-engineering, building-dbt-semantic-layer, adding-dbt-unit-test, working-with-dbt-mesh) | Apache-2.0 | b8facde (2026-10-21) | Accepted as an optional registry row, not vendored | First-party and specific to dbt mechanics; the `dbt-agent-skills` row in `plugins/pro-core/registry/engines.json` (installed with `/pro-data-engineering:install`) has a 40-character pin and skill names checked against the tree; this skill defers to it for dbt syntax |
| dbt-labs/dbt-agent-skills (other skills: running commands, MCP server, docs, information schema, migrations, mermaid) | Apache-2.0 | b8facde | Rejected | Tool operation and migration help that the pipeline judgement does not route to |
| great-expectations/great_expectations (`great_expectations/.agents/skills`: gx-configure-data-source, gx-configure-expectations, gx-configure-checkpoint) | Apache-2.0 | 43cc60f (2026-08-19, path history) | Rejected as a registry row, referenced as a tool | The skills ship inside the Python package and the repo documents installing them from there. So there is no pinnable skills CLI source; checks are described tool-neutrally here |
| wshobson/agents `plugins/data-engineering` (airflow-dag-patterns, data-quality-frameworks, dbt-transformation-patterns, spark-optimization, data-engineer agent) | MIT | 6bd8827 (2026-12-25) | Rejected | A tool catalogue with code patterns; the data-quality skill lists checks by dimension but has no replay, late data or reconciliation reasoning, which is what this plugin adds |
| databricks/databricks-agent-skills (`databricks-pipelines`, `databricks-lakeflow-connect`, `databricks-jobs` and others) | Databricks License (not an open licence; terms tie use to Databricks services) | 0c0b302 (2026-12-29) | Rejected for vendoring, cited as a reference | Needs the Databricks CLI and is vendor-specific; the licence is not one this marketplace can redistribute |
| MicrosoftDocs/Agent-Skills (`azure-data-factory`, `azure-synapse-analytics`, `azure-databricks`, `azure-stream-analytics`, `azure-event-hubs`) | CC-BY-4.0 | 245898a (2026-12-21) | Rejected for vendoring, used as a map to official pages | Generated indexes of documentation URLs that need network access and a docs MCP; the official pages they list were read directly instead |
| microsoft/skills | MIT | a50fc3f (2026-12-14) | Rejected | Azure SDK and service skills; no Data Factory, Fabric or Power BI modelling skill found in the tree |
| anthropics/knowledge-work-plugins `data` (validate-data, explore-data, sql-queries) | Apache-2.0 | cda82fc (2026-12-18) | Rejected as a dependency, read for pitfalls | Tied to connector tools and slash commands; its join explosion and denominator checks agree with this plugin and are restated in the references |
| anthropics/skills | none stated on the repo | (2026-12-22 push) | Rejected | No data engineering or data analysis skill in the tree |

## Official documentation read

| Source | URL | Used for |
| --- | --- | --- |
| Azure Data Factory, incremental copy overview | https://learn.microsoft.com/en-us/azure/data-factory/tutorial-incremental-copy-overview | Watermark, change tracking and last-modified patterns |
| Azure Data Factory, copy activity to Azure SQL Database | https://learn.microsoft.com/en-us/azure/data-factory/connector-azure-sql-database | Write behavior insert or upsert with key columns |
| Azure Data Factory, tumbling window trigger | https://learn.microsoft.com/en-us/azure/data-factory/how-to-create-tumbling-window-trigger | Retry policy default of 0, dependencies, max concurrency, rerun |
| Delta Lake merge | https://docs.delta.io/ | Merge semantics for an idempotent upsert (UNVERIFIED here: not read) |
| dbt documentation | https://docs.getdbt.com/ | Tests, unit tests, model versions (UNVERIFIED here: not read) |
| Great Expectations documentation | https://docs.greatexpectations.io/ | Expectation suites and checkpoints (the install page for the bundled skills was read) |

## Not verified

- Merge semantics with duplicate source matches on each engine.
- Exact behaviour of mapping data flow dedup and alter-row transformations.
- Any claim about Synapse retirement or roadmap: none is made.
