# Sources

Checked 2026-12-29.
Official pages were fetched as Markdown from Microsoft Learn and read for the claims used in `powerbi-semantic-model.md`, `vendor-depth-azure-fabric.md` and `worked-trace-adf-fabric-powerbi.md`.
Candidate skill repositories were inspected through `gh api`: tree, licence and the head of the relevant `SKILL.md`.
Nothing was installed or copied; the references are original text.
Items marked UNVERIFIED were written from general knowledge.
Limits, modes and defaults change often: check current documentation before use.

## Candidate skill sources

| Candidate | Licence | Last commit read | Decision | Reason |
| --- | --- | --- | --- | --- |
| dbt-labs/dbt-agent-skills `building-dbt-semantic-layer` and `working-with-dbt-mesh` | Apache-2.0 | b8facde (2026-10-21) | Accepted as optional registry row | Authoritative for MetricFlow YAML and model versions; this skill defers for file shapes (the `dbt-agent-skills` row in `plugins/pro-core/registry/engines.json`, installed with `/pro-data-engineering:install`) |
| microsoft/powerbi-modeling-mcp | MIT | (repo pushed 2026-12-21) | Rejected | An MCP server that edits a live model, not a skill; this plugin never opens a workspace |
| MicrosoftDocs/Agent-Skills (azure-data-factory, azure-synapse-analytics, azure-analysis-services) | CC-BY-4.0 | 245898a (2026-12-21) | Rejected for vendoring | Generated URL indexes needing network access; no Fabric or Power BI semantic modelling skill exists in the tree, only Azure Analysis Services |
| microsoft/skills | MIT | a50fc3f (2026-12-14) | Rejected | Azure SDK skills; a Fabric management SDK skill exists but covers provisioning, not modelling |
| databricks/databricks-agent-skills (`databricks-metric-views`, `databricks-aibi-dashboards`) | Databricks License | 0c0b302 (2026-12-29) | Rejected | Vendor-specific and under a licence this marketplace cannot redistribute |
| wshobson/agents `plugins/business-analytics` (kpi-dashboard-design, data-storytelling) | MIT | 6bd8827 (2026-12-25) | Rejected | Presentation and KPI design; no grain, SCD or fan-out reasoning |

## Official documentation read

| Source | URL | Used for |
| --- | --- | --- |
| Power BI, row-level security | https://learn.microsoft.com/en-us/fabric/security/service-admin-row-level-security | Roles, viewers only, single direction security filters, dynamic RLS, guests, Direct Lake behaviour |
| Power BI, many-to-many relationships | https://learn.microsoft.com/en-us/power-bi/transform-model/desktop-many-to-many-relationships | Bridging table modelling |
| Power BI, star schema guidance | https://learn.microsoft.com/en-us/power-bi/guidance/star-schema | Fact and dimension roles, consistent grain, surrogate keys, slowly changing dimensions |
| Power BI, incremental refresh overview | https://learn.microsoft.com/en-us/power-bi/connect-data/incremental-refresh-overview | RangeStart and RangeEnd, partitions, folding, refresh limits, republish caveat |
| Fabric, Direct Lake overview | https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview | Framing as refresh, variants, fallback, RLS notes |
| Fabric, lakehouse and Delta tables | https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-and-delta-tables | Delta tables, optimisation defaults |
| Azure Data Factory pages | see `data-pipelines/sources.md` | Orchestration details |
| DAX overview | https://learn.microsoft.com/en-us/dax/dax-overview | Measure and filter context vocabulary |
| Ralph Kimball and Margy Ross, The Data Warehouse Toolkit | book | Grain, fact types, conformed dimensions, slowly changing dimension types |

## Not verified

- DAX function names for role-playing dates and time intelligence.
- Capacity limits and licensing requirements of any Fabric or Power BI feature.
- Synapse specifics beyond the shared pipeline concepts.
- Delta merge duplicate-match behaviour.
