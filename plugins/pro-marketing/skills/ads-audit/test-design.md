# Test design

End every audit with exactly one test.
Choose the one with the largest expected effect on the decision and the cleanest read.
A hypothesis must be able to lose.

## Fields

- Hypothesis: one sentence naming the expected direction.
- Change: the single thing that differs between arms.
- Metric: one primary metric, for example CPA or CTR from summed counts.
- Comparison: control against variant, or a holdout, over the same dates and weekdays.
- Minimum sample or duration: in counts of clicks or conversions per arm and at least one full week.
  State the counts.
  Do not derive them from currency.
- Stopping rule: the sample or date at which the test ends and the result is read.
  Do not stop early on a good-looking day.
- Rollback: how the account owner returns to the earlier state and what triggers it.
- Confounders to hold still: budgets, other creatives and tracking.
- Approval: the account owner runs the change.
  This skill drafts it and does nothing else.

## Example

Hypothesis: replacing the Spring Boots hero image lifts CTR by at least 15 percent relative.
Change: new image, same copy, same audience.
Metric: CTR from pooled counts.
Comparison: 50-50 split for 14 days with the same weekdays.
Minimum: 400 clicks per arm.
Stopping rule: read at day 14 or 400 clicks per arm, whichever is later.
Rollback: restore the old image if CTR in the variant is more than 20 percent below control after 200 clicks.
