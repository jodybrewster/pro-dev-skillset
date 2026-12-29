# Slowly changing dimensions

## Choose per attribute

| Type | What happens on change | Use when |
| --- | --- | --- |
| 0 | Never changes | Original signup channel, birth date |
| 1 | Overwrite on every version of the natural key | Corrections and attributes where only the current value matters (a display name) |
| 2 | Close the old row and add a new one | Attributes that reports must see as they were (region, tier, owner) |
| 3 | Keep the previous value in a column | A single "before and after" comparison |

Decide per attribute, not per table.
A customer dimension can hold name as type 1 and region and tier as type 2.
A type 1 change overwrites the attribute on every version of the natural key, not only the current row, or old rows keep showing a stale name.
The cost of type 2 is more rows and a more careful join.

## Type 2 mechanics

- Columns: surrogate key, natural key, the tracked attributes, a valid-from date and a valid-to date (null for the current row).
  An is-current flag is a convenience and must agree with the dates.
- Use the effective date from the source when it exists.
  Using the load date shifts history by the delay between the change and the load.
- Detect change by comparing the tracked attributes or a hash of them.
  Do not compare the untracked ones.
- Intervals are half-open: valid from the start date up to but not including the valid-to date.
  Closed on both ends overlaps on the change day.
- There is exactly one row valid for a natural key on any date.
  Test that for overlaps and gaps.
- Process snapshots in order.
  An older snapshot arriving after a newer one cannot rebuild the history in between.
  Count and report it rather than guess.
- A delete is a state to model (an end date or a flag) and not a row to remove.

## The join that matters

The fact stores the surrogate key of the dimension row valid at the event time.
That one rule gives "region as it was".

Joining the fact to the current row by natural key gives "region as it is now" for the whole history.
The grand total stays correct while every slice moves.
In the fixture, one customer moved from North to South on 2026-03-01 and the current-row join moves 5500 of revenue from North to South: North reads 4200 against the correct 9700.
Only a check by slice against an independent source sees it.

When a report really wants the current value (for example "customers now in the South and what they ever bought") say so in the name of the measure or the column.

## Late-arriving facts and dimensions

- A late fact is resolved by the event date and lands on the old version when the customer has since changed.
- A fact whose dimension row does not exist yet points at the unknown member.
  Re-resolve all unknown members after each dimension load.
  The resolution is a pure function of the fact and the dimension history and repeating it is safe.
- A dimension row that arrives late with an effective date in the past forces re-resolution of facts after that date.
  Bound how far back you are willing to repair and quarantine the rest.

## Semantic model implications

- Relate the fact to the dimension on the surrogate key.
  A relationship on the natural key to a type 2 dimension is not one-to-many because the key repeats.
- Counting customers needs a choice: distinct natural keys (people) or dimension rows (versions).
  Name the measure for the one you mean.
- Row-level security on a type 2 dimension filters on the attribute value in each version.
  Decide whether access follows the attribute at the event time or the current one and write it down, because the two give different numbers for a person who moved.
