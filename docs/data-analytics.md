# Data and analytics family

Five plugins of this marketplace touch data.
Each one serves a different person and none of them is installed by the starter.
This page says who owns what, how Claude finds the right one when you just ask and how to install only the pieces you need.

## Who owns what

| Plugin | Audience | Owns | Does not own |
| --- | --- | --- | --- |
| `pro-data` | Application developers on JavaScript and TypeScript | ORM and persistence in code: Prisma and Drizzle schema work, relations, NextAuth data patterns | Engine internals, analytical models, statistics |
| `pro-database` | Developers and database administrators | Engines and their internals: data models and keys for a store, indexes, query plans, locks, migrations, backup and restore, replication | Warehouse and semantic models, pipelines, statistics |
| `pro-data-engineering` | Data engineers, analytics engineers and analysts | Pipelines (ingestion, idempotent replay, late data, schema drift, reconciliation), analytical models (grain, dimensions, measures, Power BI semantic models, optional Azure Data Factory and Fabric depth), applied data analysis (profiling, uncertainty, experiment design, causal limits) | Predictive models, marketing economics, database engines |
| `pro-ml` | Machine learning engineers | Predictive models: framing, leakage, validation, deployment and monitoring | General statistics, pipelines in general |
| `pro-marketing` | Marketers working from exports | Campaign reports, tracking audits, unit economics, ad and page test arithmetic, media incrementality methods | General statistics, pipelines, warehouse models |

`pro-data-engineering` is a separate plugin because its audience is not the audience of any other one on this list.
A data engineer or an analytics engineer wants pipelines, dimensional models and semantic layers and has no use for ORM schemas or a DBA's lock reference.
An application developer wants the opposite.
Keeping them apart keeps the descriptions in context short and keeps routing accurate for each person ([ADR-0013](./decisions/0013-plugin-layering.md)).

## One owner for general statistics

Statistics shows up in every one of these plugins and one place owns it.
The `applied-data-analysis` skill in `pro-data-engineering` owns descriptive statistics, intervals, tests, power concepts, experiment design principles such as the unit of randomisation and the limits of causal claims.
The other plugins keep their specialist content and carry a minimal safe version of the rules they need, because each plugin installs on its own.
`pro-marketing` `experiment-design` keeps campaign units, holdouts, geo tests and conversion lags and points to `applied-data-analysis` for peeking, sample ratio mismatch, multiple comparisons and reading a non-significant result.
`pro-ml` `ml-experiments-and-validation` points to it for comparing runs.
ORM-level N+1 is application persistence and belongs to `pro-data`.
`pro-database` `database-engineering` covers the plan and index for the queries an N+1 sends.

| Question | Method owner | Reasoning behind it |
| --- | --- | --- |
| Is this difference real, how sure are we, what should the experiment unit be | `applied-data-analysis` | itself |
| Did a campaign or channel cause incremental revenue | `pro-marketing` `measurement-strategy` for the method (geo holdout, lift test, media mix) | `applied-data-analysis` for the general causal reasoning |
| Sample size and significance of an ad or landing page test | `pro-marketing` `experiment-design` for campaign units, lags and the sample size arithmetic | `applied-data-analysis` for peeking, sample ratio mismatch, multiple comparisons and dependence, when installed. Marketing carries a minimal version for users without it |
| A model scores well offline and badly in production | `pro-ml` | `applied-data-analysis` for sampling and distribution shift reasoning when asked |
| Do the numbers in a report match the source | `pro-data-engineering` `data-pipelines` and `analytical-modelling` | none |

When only `pro-data-engineering` is installed, `applied-data-analysis` answers a campaign question with the general reasoning and says that the marketing specialist exists.
When both are installed, the marketing skill leads on its own method and defers the general rules to `applied-data-analysis` instead of restating them.

## Just ask

You do not need to know a plugin name.
Ask the question the way you would ask a colleague.
When a specialist that fits is not installed in the project, Claude Code adds a short note and asks once whether to install it ([capability discovery](./capability-discovery.md)).
After a yes it runs the install for the project scope and asks you to run `/reload-plugins`.
After a no it records the decline and stays quiet for that project.

Requests that lead to `pro-data-engineering`:

- "We have duplicate orders in the warehouse after the nightly load retried."
- "Revenue in the report is double what finance says."
- "Late events keep changing last month's numbers."
- "Set up row-level security and incremental refresh in the Power BI model."
- "Is this difference between the two groups real or noise?"

Requests that go elsewhere:

- "Why is this query so slow?" goes to `pro-database`.
- "Build a churn model and check it for leakage." goes to `pro-ml`.
- "What are the CPA and ROAS of the paid search campaign?" goes to `pro-marketing`.
- "Make the bars in the chart blue." needs none of them.

## Install only what you need

Every plugin here stays installable under its existing id.
Nothing is added to `pro-dev-starter` or to any default install.
Run the command for the plugin you want in the project that needs it.

```bash
# a data engineer or analytics engineer
claude plugin install pro-data-engineering@pro-dev-skillset --scope project

# a data engineer who also tunes the source databases
claude plugin install pro-data-engineering@pro-dev-skillset --scope project
claude plugin install pro-database@pro-dev-skillset --scope project

# an application team with an ORM and a warehouse downstream
claude plugin install pro-data@pro-dev-skillset --scope project
claude plugin install pro-database@pro-dev-skillset --scope project
claude plugin install pro-data-engineering@pro-dev-skillset --scope project

# a data science team that ships models
claude plugin install pro-ml@pro-dev-skillset --scope project
claude plugin install pro-data-engineering@pro-dev-skillset --scope project

# a marketing analyst with exports and a statistics question
claude plugin install pro-marketing@pro-dev-skillset --scope project
claude plugin install pro-data-engineering@pro-dev-skillset --scope project
```

For Codex the form is `codex plugin add pro-data-engineering@pro-dev-skillset`.
Restart the session or run `/reload-plugins` afterwards.

After installing, run `/pro-core:pro-dev install`.
It checks what is installed, offers the optional engines that the installed plugins route to and asks before it installs anything.
A row for the dbt Labs agent skills is proposed for `pro-data-engineering` and is meant for teams that run dbt and would be an ask-first engine.
Until that row lands in the registry, `/pro-core:pro-dev install` has nothing new to offer for this plugin and everything works without it.

## One business, six requests

Larkspur Coffee Roasters is fictional.
It sells coffee and merchandise online, runs an orders database for the shop and loads a warehouse for finance.
Over one week six requests arrive.

| Request | Where it goes | Why |
| --- | --- | --- |
| The order lookup page takes 12 seconds on Mondays. Here is the query plan. | `pro-database` `database-engineering` | The cost is in the plan: an estimate far from the actual rows, an index that does not fit. Engine internals |
| The order history page makes one query per line item through Prisma. | `pro-data` `prisma-schema-patterns` | An ORM N+1 is found in the ORM query log and fixed with `include`, batching or fewer columns. `pro-database` covers the plan and index of the queries it sends and what the burst does to the pool. Ask it when the question moves there |
| The warehouse shows duplicate orders after last night's retries. | `pro-data-engineering` `data-pipelines` with `analytical-modelling` | The first step is to check whether the fact table is unique on its grain. Often the load is idempotent and the duplicates come from a many-to-many join in the report, which is a model problem and not an ingestion one |
| Did the autumn email campaign cause incremental revenue? | `pro-marketing` `measurement-strategy` leads; `applied-data-analysis` supplies the general causal reasoning | A holdout or lift design is the marketing specialist's method. Without `pro-marketing`, `applied-data-analysis` answers with the general limits and what design would earn a causal claim |
| Predict which customers will churn next quarter. | `pro-ml` | Framing, leakage and validation of a predictive model |
| Change the colour of the bars in the revenue chart. | none | No data question here. The design plugins cover chart styling if installed |

The third row has a worked example you can run.
The fixture in `tests/fixtures/data-engineering/` loads a retry duplicate, a corrected line, a late event and an event that is too late into a local star schema, then reports revenue by category two ways.

```bash
node tests/fixtures/data-engineering/pipeline/run.mjs
node tests/fixtures/data-engineering/pipeline/run.mjs --category-model unweighted
```

The first run reconciles to 24600 cents.
The second reports 36600 because the gift box sits in two categories and its revenue is counted in both.
The reconciliation fails with a diagnosis that the report is 1.488 times the source and a join is multiplying rows.
The fact table passes its own grain check in both runs, which is why the check that matters is the one that compares the report with the source.
The tests in `tests/unit/data-engineering.test.mjs` also cover a late event restating a closed month, a slice that is wrong while the total reconciles and a region-level access boundary.
The same pipeline is traced onto Azure Data Factory, a Fabric lakehouse or warehouse and a Power BI semantic model in `plugins/pro-data-engineering/skills/analytical-modelling/worked-trace-adf-fabric-powerbi.md`, with what the local run proves and what a real workspace must still prove.

## What none of this does

- It does not connect to a database, a warehouse, a pipeline service or a Power BI workspace.
- It does not state prices, capacity limits, service levels or compliance conclusions that you have not given.
- It does not run the upstream tools: dbt, Great Expectations and the cloud services are named so that you can run them.
- It does not replace a live evaluation: the local tests prove logic and the reviewer agent gives a second reading and neither proves that your platform behaves the same way.

## Related

- [specialists.md](./specialists.md): how specialist plugins are selected by the review loop.
- [capability-discovery.md](./capability-discovery.md): how the install note works.
- [marketing.md](./marketing.md): the marketing plugin guide.
