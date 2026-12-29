# Quality checks, lineage, freshness and reconciliation

## Quality dimensions as checks

| Dimension | Example check | Where |
| --- | --- | --- |
| Completeness | Not-null on required columns; row count against a control total | Staging and mart |
| Uniqueness | The grain key is unique | Every layer where the grain is declared |
| Validity | Accepted values, ranges, formats | Staging |
| Consistency | Fact keys exist in dimensions; related totals agree | Mart |
| Timeliness | Maximum event time and maximum ingestion time against the stated expectation | Source and mart |
| Accuracy | Reconciliation to an independent source | Mart and report |

Put each check where the cause can still be seen.
A uniqueness failure in the report layer is a symptom.
The check that matters sits right after the step that could have produced it.

## Block or warn

- Block when downstream use would be wrong in a way people act on: a duplicated grain key, a broken reconciliation, a missing required column.
- Warn when the data is usable and someone should look: a soft range, a small null rate rise.
- Every warn needs an owner and an expiry.
  A warning nobody reads is noise and teaches people to ignore blocks.
- Tools differ in syntax and not in idea: dbt tests, Great Expectations expectation suites and checkpoints, SQL assertions and platform-native quality rules.
  Choose by what the team already runs.
  Never claim a check ran when you only drafted it.

## Reconciliation design

A reconciliation compares the output with the source through a path that shares no code with the loader.

1. Pick a control total at the grain of the output: row count and one additive amount.
2. Compute it from the source with the simplest possible logic: latest version per key, sum of amount.
3. Write the equation that must hold: source total equals warehouse total plus quarantined total.
   Everything set aside is on the right side.
4. Check at more than one level: the grand total, then each slice people read (region, month, category).
   A join to the current version of a dimension keeps the grand total right and rewrites every historical slice.
5. Check the grain of the fact: rows equal distinct keys.
6. Check the report against the fact, not only the fact against the source.
   A bridge or a many-to-many join multiplies a total after the fact table is correct.
   The fixture shows this: the fact reconciles and the category report is 1.488 times too high.
7. Under an access boundary, reconcile the scoped report with the scoped source.
   Comparing a filtered report with an unfiltered total fails for the right reason and teaches nothing.
8. Do not add a tolerance unless the owner states one.
   Money columns in integer minor units reconcile exactly.
   Floating point sums need a stated tolerance and a note about it.
9. Record the result with the time, the batch ids and the totals.
   A reconciliation nobody can read later does not help the next incident.

A mismatch is a finding with a diagnosis, not a number: say which equation failed and which join or step is the likely cause.
The ratio of report to source is a useful hint: 2.0 points at a two-way fan-out, a small ratio points at a missed late batch or a quarantine.

## Freshness

- Measure two things: the newest event time in the target and the newest ingestion time.
  A pipeline can be on time and stale because the source stopped producing.
- Compare with the expectation the owner states.
  When none exists, report the lag as measured and say the expectation is UNSET.
- Alert the owner of the dataset, not a shared channel nobody owns.

## Lineage

- Table-level lineage answers "what breaks if this changes".
  Column-level lineage answers "where does this number come from".
- Generate lineage from the code where possible (dbt, the orchestrator, the platform catalog).
  A hand-drawn diagram is stale on the day it is saved.
- Use lineage for impact analysis before a breaking change and for tracing a wrong number back to a step.

## Data quality review output

For each dataset: grain, key, checks and where they run, what blocks, what warns, who owns each warning, the reconciliation equation with its latest result and the UNSET inputs.
