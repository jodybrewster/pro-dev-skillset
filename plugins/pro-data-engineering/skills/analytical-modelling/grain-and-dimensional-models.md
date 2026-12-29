# Grain and dimensional models

## Declare the grain first

The grain is the sentence "one row per ...".
Write it before naming columns.
Examples: one row per order line version, one row per account per day, one row per shipment leg.

Everything else follows:

- The dimension keys on the fact are the things that describe one row at that grain.
- Every measure on the fact must be true at that grain.
  An order-level shipping fee stored on each line counts the fee once per line.
- Two grains in one table is the root of most double counting.
  Split the table or move the coarse measure to its own fact.

Check the grain with a query that compares the row count with the count of distinct grain keys.
Run it after every load.

## Fact types

| Type | Grain | Typical use | Watch for |
| --- | --- | --- | --- |
| Transaction | One event | Sales lines, clicks, payments | Late events, corrections as new versions |
| Periodic snapshot | One entity per period | Account balance per day, stock per week | Semi-additive balances: sum across entities and never across time |
| Accumulating snapshot | One process instance | Order from placed to delivered | Updates in place and several date keys |
| Factless | One occurrence with no numeric measure | Attendance, eligibility | Counting rows is the measure |

## Dimensions

- Use a surrogate key on each dimension.
  The fact stores the surrogate key.
  Keep the natural key as an attribute.
- Conformed dimensions are shared by several facts with the same meaning and keys.
  They are what makes "revenue by region" and "returns by region" comparable.
- A date dimension is a table, not a function.
  It carries the calendar attributes people filter on (month, fiscal period, weekday).
- A role-playing dimension is the same dimension used for several roles (order date, ship date).
  Model each role as its own relationship or its own view.
- A degenerate dimension is an identifier with no attributes, such as an order number, kept on the fact.
- Keep a row for the unknown member and use it for facts whose dimension row is not yet known.

## Many-to-many and fan-out

A product that sits in two categories makes the join from fact to category a one-to-many from each line.
Summing the line amount across categories counts the line twice.

Options, from best to worst:

1. Change the grain so the match is single: use the primary category.
   Simple and honest when "primary" has a business meaning.
2. Allocate: add a weight to the bridge so the weights for one product sum to one (store basis points as integers) and allocate the amount with a method that keeps the sum exact.
   Allocate in the pipeline into a fact at line and category grain when the report reads by category.
3. Keep the bridge for filtering and counting only ("orders containing category X") and never sum a fact measure through it.
4. Sum through the bridge on purpose and label the column "revenue of orders touching the category, overlapping".
   Rarely right and must never be summed across categories.

Test: the breakdown must sum to the total.
The fixture's unweighted bridge gives category rows that sum to 36600 against a source total of 24600.
In a Power BI model the grand total with no category filter still reads 24600 and only the category rows overflow, so the grand total alone does not catch it.

A chasm or fan trap is the same fault seen from two facts: joining two facts through one dimension multiplies rows.
Aggregate each fact to the shared dimension grain first, then combine.

## Additivity

| Kind | Example | Rule |
| --- | --- | --- |
| Additive | Revenue, units | Sum across any dimension |
| Semi-additive | Balance, inventory | Sum across entities, take the last or the average across time |
| Non-additive | Ratios, distinct counts, percentages | Compute from additive parts at the level asked; never sum |

## Warehouse, lakehouse and layers

- A warehouse stores modelled tables under a SQL engine.
  A lakehouse stores open table files with a SQL endpoint over them.
  Both can hold a star schema.
  Choose by the skills and tools the team already runs and by where the other data lives.
- Layers (raw, cleaned, modelled) are a convention for isolating failure.
  Names vary (bronze, silver, gold in lakehouse language).
  Keep raw append-only so a replay is possible.
- A wide denormalised table is fine for one consumer and a small grain.
  It repeats dimension attributes and makes history changes expensive.
  Prefer the star when several reports share the facts.
- A snowflake (normalised dimensions) saves storage and costs joins and usability.
  Collapse it in the semantic layer unless the sub-dimension is shared.

## Review checklist

1. Is the grain written and unique after each load?
2. Does every measure hold at that grain?
3. Is every many-to-many path allocated or excluded from sums?
4. Are dimension attributes resolved as of the event?
5. Is there an unknown member and a repair for late dimensions?
6. Does the sum of any breakdown equal the total?
7. Are non-additive measures computed from parts?
8. Is each measure defined once?
