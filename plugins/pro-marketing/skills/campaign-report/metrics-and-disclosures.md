# Metrics and disclosures

## Formulas

All rates come from summed numerators and denominators.
Sum the raw counts for the group and the period first.

- CTR = clicks / impressions
- CPC = spend / clicks
- CVR = conversions / clicks
- CPA = spend / conversions
- ROAS = revenue / spend

A zero denominator gives n/a.
A column that does not exist makes the metric `unsupported` and the report names the column: ROAS needs revenue, CPA needs conversions, CTR needs impressions.
In a comparison a group absent from the prior period shows `no_previous`.
Every metric carries one status: `ok`, `n/a`, `unsupported` or `no_previous`.
Blended ROAS with all revenue in the numerator is a marketing efficiency ratio and is labelled so.

## Volume floors

Floors are counts so they work in any currency.
Defaults: 100 clicks for CPC and CTR, 10 conversions for CPA, ROAS and CVR.
Change them with `--min-clicks` and `--min-conversions`.
The script flags a group or total below a floor as `low_volume` and still prints its change.
Below a floor write "too small to call" with the counts.
A percent change shows in the written report only when both periods clear the floor.

## Over-claim ratio

Over-claim ratio = platform-claimed conversions (or value) / business-recorded conversions (or value) for the same platforms and period.
The script computes it as `over_claim_conversions` and `over_claim_revenue` from the `business_conversions` and `business_revenue` columns.
It is the one place platform claims are added together.
It is shown as a ratio and never as a total of results.
A ratio above 1.3 is worth a line in the report.
Treat the threshold as a prompt to look, not a verdict.
Do not turn the ratio into a correction factor for platform numbers.
It needs the business columns, so without them the report says so.

Feeding business figures: the store or CRM figure covers a scope, not one platform row.
Put it on one row of that scope and leave `business_conversions` and `business_revenue` empty on the other rows.
An empty business cell is "not reported", not zero.
The row still counts for spend, clicks, conversions and revenue.
The output states how many rows had no business figure.
A scope where no row reports a business figure shows n/a for the business sums and the over-claim ratios.
Two platforms that claim 90 each against one store figure of 71 are two platform rows with the 71 on one of them.
Group by `campaign` or `none`; grouping by `channel` would set the 71 against one platform's claims alone.

## Comparability gate

Before comparing two periods check each item.
If one fails, still show the numbers and say which item failed.

1. Same length in days.
2. Same weekdays covered, so a week with two weekends is not set against one with one.
3. Same currency and time zone.
4. Same attribution window and counting rule.
5. Same conversion definition and the same set of campaigns.
6. Both periods mature: the latest days of the recent period are still receiving conversions when conversion lag exists.
   The script raises `partial_period` (a warning) when the latest date is within 3 days of the `--as-of` date.
   It raises `unequal_periods` when the two periods differ in distinct dates or weekdays.
7. No known tracking change inside either period.

A partial period (for example a month to date) is compared only to the same span of the prior period.
Cohorts still inside their window are pending and are never called failed.
Never divide a full period's spend by a partial period's results.

## Source of truth

Revenue and business conversions come from the store or CRM figure the user supplies.
Platform conversions stay labelled as claims from each platform.
Label every figure with its source and range, for example "412 purchases, store, 1-30 Nov UTC".
Read agreement between sources as direction, not as an exact match.

## Repeatable runs

Pass `--as-of YYYY-MM-DD` so the freshness check does not depend on the day the script runs.
Without it the date is today in UTC.

## Normalise before comparing

Align currency, time zone and day boundaries, campaign names and status vocabulary before any comparison.
A conversion counted by click date and one counted by conversion date differ by design.

## Language

Observed: numbers in the file.
Reported: figures a platform states.
Inferred: a reading of the numbers, always worded as a hypothesis.
Banned: "caused", "drove", "because of the new creative", "thanks to", "resulted from".
Allowed: "coincided with", "consistent with", "moved alongside", "the data cannot show why".

Adapted from Insightful-Pipe/marketing-skills skills/blended-roas-report (efba88b), MIT, Copyright (c) 2026 InsightfulPipe.
Adapted from coreyhaines31/marketingskills skills/attribution and skills/analytics (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
