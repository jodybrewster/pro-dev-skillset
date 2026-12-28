# Access patterns

Method for turning a vague "we need a database" into a design input.
Do this before naming an engine.

## Method

1. List every read and write the system performs, from code, API routes, jobs and reports.
2. For each, record the keys it supplies, the data it returns, how often it runs, how fast it must answer and how stale a result may be.
3. Mark any figure nobody has given as UNSET.
   Do not fill it with a plausible number.
   If a figure is an estimate, write "assumption" and who can confirm it.
4. Group patterns by the entity they touch.
5. Note which patterns need a transaction across entities.
6. Note growth and retention per entity.
7. Only then choose a model and keys.

## Template

| Id | Pattern | Read or write | Supplied keys | Returns | Frequency | Latency need | Staleness allowed | Transaction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Get an order with its lines | read | tenantId, orderId | one order, up to 50 lines | high, UNSET | UNSET | none | no |
| P2 | Place an order | write | tenantId, customerId | new order id | medium, UNSET | UNSET | none | yes, order plus stock |
| P3 | List a customer's open orders | read | tenantId, customerId | up to 20 summaries | medium, UNSET | UNSET | seconds | no |
| P4 | Monthly revenue by product | read | date range | aggregate | one run a day | minutes | a day | no |

Names are fictional.
The frequency column stays UNSET until someone supplies it from a metric or a stated estimate.

## Reading the table

- Many patterns that fetch one entity by key and its children point at documents or key-value access.
- Many patterns that join across entities with varied filters point at relational.
- P4 style scans over history point at an analytical store or a replica, not the transactional store.
- A pattern with a strict transaction across two entities pulls those entities into one store or one partition.
- A pattern with high write frequency and one dominant key value is a hot-partition risk.

## Evidence sources

| Source | Gives |
| --- | --- |
| API routes and handlers | the reads and writes the system offers |
| ORM models and repositories | entities, relations, the query shapes in use |
| Slow-query log or query store output | real frequency and cost, if the person supplies it |
| Metrics dashboards the person supplies | rates and latencies |
| Product requirements | tolerated staleness, retention, reporting needs |
| Infrastructure files | current engine, throughput setting, partition key |

## Checks before moving on

- Every write has a row.
  Teams forget background jobs, imports and deletions.
- Every row has a supplied-keys cell.
  A read with no usable key forces a scan or a secondary index.
- Deletion and retention have a row each.
- At least one pattern has a stated latency or an explicit UNSET with an owner to ask.
