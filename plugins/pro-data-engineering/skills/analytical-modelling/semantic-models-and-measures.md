# Semantic models and measures

## What the layer is for

A semantic model puts one definition of each measure and each dimension between the warehouse and every report.
Its value is that two reports cannot disagree about what revenue means.
It is also the place where wrong joins and wrong aggregations become visible to people, which is why it needs tests.

## Define a measure

Write each measure with:

- Name and a plain-language meaning.
- The fact and the grain it is computed over.
- The aggregation: sum, count, distinct count, ratio of two measures.
- Additivity (see the grain reference).
- Filters it carries (for example only completed orders) and why.
- The owner who signs the definition.
- A source total it must reconcile to and at which slices.

Rules:

- A ratio is the ratio of two aggregated measures.
  Average order value is total revenue over distinct orders.
  An average of row-level ratios or an average of group averages, weights every group the same and is wrong unless that is the intent.
- A distinct count across groups is not additive.
  The sum of per-category order counts exceeds the order count when an order spans categories.
  In the fixture the categories add to 9 and the distinct orders are 6.
- Money is stored in minor units as integers or in a decimal type.
  Convert for display at the last step.
- Currency and unit are part of the measure.
  Never add across currencies without a stated rate source and date.
- Time intelligence (year to date, same period last year) needs a proper date table with no gaps.
- A calculated column is stored per row at refresh.
  A measure is computed at query time in the current filter context.
  Use a measure for anything that must respond to slicers.

## Metric layers outside a BI tool

A metric layer defines measures in code that several tools read.
dbt's semantic layer (MetricFlow) is one; the warehouse and BI vendors ship others.
The questions are the same: entities and keys that set the grain, dimensions, metrics with types (simple, ratio, derived, cumulative) and a time spine.
When the upstream dbt agent skills are installed, use them for the semantic layer YAML specs and the MetricFlow validation steps they describe.
Do not write a spec version from memory; the file shape differs between dbt versions: check the installed one.

## Testing measures

1. Reconcile the headline measure to a source total at the grand level.
2. Reconcile at each slice people read.
3. Check that every breakdown sums to the total for additive measures.
4. Check the access boundary: the scoped total equals the scoped source total.
5. Pin a few hand-computed cases as tests (the fixture's expected numbers are written beside the tests that check them).
6. Re-run after every model change.

## Grain and filter context

A measure is evaluated in a filter context made of the slicers, the rows and columns of the visual, the relationships and any access filters.
The number changes when any of those change, by design.
Two faults to look for:

- A filter that does not reach a table because the relationship is inactive, filtered the wrong way or missing.
  The measure then ignores the slicer.
- A filter that reaches through a many-to-many path and multiplies rows.
  The measure then overcounts.

Both show up as a breakdown that does not sum to the total or a slicer that does nothing.
