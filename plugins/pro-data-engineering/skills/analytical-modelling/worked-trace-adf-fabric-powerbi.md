# Worked trace: Larkspur Coffee Roasters, from files to a report

A fictional business sells coffee and merchandise online.
The executable fixture is in the marketplace repo under `tests/fixtures/data-engineering/` with its tests in `tests/unit/data-engineering.test.mjs`.
Run it with `node tests/fixtures/data-engineering/pipeline/run.mjs`.
This page maps the same pipeline onto Azure Data Factory, a Fabric lakehouse or warehouse and a Power BI semantic model.
Nothing here provisions or runs anything.
The local run proves the logic.
The service run must prove that the platform does what the mapping assumes.

## The data

| File | What it is |
| --- | --- |
| `customers_2026-02-28.csv`, `customers_2026-03-02.csv` | Full customer snapshots; customer C002 moves from North to South effective 2026-03-01 |
| `orders_batch_1.csv`, `orders_batch_2.csv` | Order line events in integer cents; batch 2 holds a retry duplicate, a corrected version of a line, a late event and an event too old to accept |
| `products.csv`, `product_categories.csv` | Products and a category bridge; the gift box belongs to Gifts and Coffee with half weight each |

Numbers after loading everything (cents): total 24600 from 7 lines and 6 orders.
By region as of the event: North 9700, South 12500, East 2400.
By month: 2026-02 17700 and 2026-03 6900.
By category with allocation: Coffee 15000, Gifts 6000, Merch 3600.
One line of 1500 is quarantined as too late.

## Step by step

| Step | In the fixture | Azure Data Factory | Fabric | Power BI |
| --- | --- | --- | --- | --- |
| Ingest | `loadOrders` reads a batch | Copy activity from the file store or source into a raw landing area, one run per window | Files or a raw Delta table in a lakehouse; a copy job is an option | none |
| Window and watermark | `horizon` is the maximum event time; lateness limit 7 days | Tumbling window trigger passes window start and end; reprocess an overlap of N days | A notebook or pipeline reads the same parameters | none |
| Idempotent load | Upsert on order and line with a version rule and a batch checksum | Copy to a staging table then a merge or an upsert write behavior with the key columns where the sink supports it; record the window id and a checksum in a control table | A Delta merge on the business key and version in a notebook or a warehouse merge; check merge semantics in current documentation | none |
| Quarantine | `rejects` with reason | A reject output or a quarantine table written by the pipeline | A quarantine Delta table | none |
| Dimension history | `loadCustomers` SCD2 with valid-from and valid-to | Copy snapshot to staging then a merge that closes and inserts | Modelled dimension table with surrogate key and validity dates | Relate on the surrogate key |
| Fact keys | `relinkFacts` resolves the key as of the event date | A post-load step or a view that joins on natural key and interval | Same step in a notebook or SQL script | none |
| Grain | One row per order and line | A uniqueness check after the load | A uniqueness test on the table | Table description states the grain |
| Category allocation | `allocate` splits an amount by weight in basis points | A step that writes a fact at line and category grain | A table `fact_order_line_category` with the allocated amount | Fact related to the category dimension; the unallocated bridge is not summed |
| Reconcile | `reconcile` compares the report with an independent source total | A pipeline step that compares control totals and fails the run | A check query or notebook written separately from the loader | A reconciliation measure that checks every breakdown sums to the grand total (through an unallocated bridge the grand total stays correct and only the category rows overflow) and a data quality report against the source totals |
| Refresh | none | Trigger a refresh as the last activity once the checks pass | Direct Lake reframes the model after Delta writes | An import model refreshes with incremental partitions covering the lateness window |
| Access boundary | `rls.mjs` region role | none | Source-side security is a separate decision from model security | A role with a filter on the customer dimension region, viewers only |

## Grain, relationships, measures

- Grain of the fact: one row per order id, line number and version latest, with the surrogate customer key, the sku, the date key, quantity, unit price in cents and the amount in cents.
- Relationships: customer dimension one-to-many to the fact on the surrogate key; product dimension one-to-many on the sku; date dimension one-to-many on the date key.
  All single direction from dimension to fact.
- Category: use the allocated fact so that revenue by category sums to the total.
  Keep the bridge only for filtering by category membership.
- Measures (sketches, not run here):
  - Revenue is the sum of the amount column.
  - Orders is the distinct count of the order id column.
  - Average order value is Revenue divided by Orders using a divide that handles zero.
- The expected values above are the tests for these measures.

## Refresh

- Import: incremental refresh on the date key with a refresh window of at least the allowed lateness to pick up the late February event in March.
  The local numbers show the effect: the February total moves from 9700 to 17700 after batch 2.
  If the refresh window were one day, the model would keep the old February value while the lakehouse held the new one.
- Direct Lake: reframing after the Delta write makes the new files visible; the same February restatement appears with no import copy.
- Tell consumers the as-of time of the numbers, because both models restate closed periods.

## Access boundary

- Role: a filter on the customer dimension keeping the rows whose region is in the user's set, assigned to viewers.
  The filter propagates to the fact through the single direction relationship and restricts revenue by month, by category and the distinct order count alike.
- Local evidence: a North role gives 9700 by region, 9700 by category and one month row.
  An unknown role sees 0.
  A scoped report reconciles to the scoped source and not to 24600.
- Platform checks that remain: the roles apply only to viewers, not to workspace admins, members or contributors; guests' identity strings match the mapping table; the Direct Lake variant in use does not fall back in a way that changes the security behaviour.

## What the local run proves and what it does not

Proves: dedup after a retry, version handling in any order, late event placement and restatement, quarantine accounting, SCD2 as-of attribution, allocation that keeps the total, reconciliation that fails on a fan-out and on a wrong slice and an access boundary that follows every path.

Does not prove: that a service's merge handles duplicate matches the way the fixture does, that a trigger passes the window you expect, that a refresh policy covers the lateness, that a role applies to your real users, capacity, cost or timing.
List those as the checks to run in the service.
