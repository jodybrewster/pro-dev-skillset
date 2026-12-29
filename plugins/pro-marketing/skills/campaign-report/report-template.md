# Campaign report template

Fill every section.
Write MISSING for an input you do not have and never estimate it.

## Disclosure block

- Period: start date to end date, length in days, weekdays covered.
- Comparison period: start date to end date, length in days. State whether it is equivalent (same length and same weekdays).
- Currency: one ISO code per section. List every other currency or symbol found and how it is shown. If the grand total is withheld, say so here and give the remedy. If a currency is unstated or only a symbol, write "unknown currency" or the symbol and never a guessed code.
- Time zone: the zone the dates are cut in.
- Data source: the export or sheet, who supplied it and the export date.
- Attribution window and counting rule: per platform, for example "7-day click, conversions counted once per click" or MISSING.
- Data freshness: latest date in the file and whether the last days are still maturing.
- Missing inputs: columns or facts that limit the report.
- Claim status: which conversion and revenue figures are platform claims and which are business results.

## Headline

One table: spend, impressions, clicks, conversions, revenue, CTR, CPC, CPA, ROAS.
Totals are summed from raw counts and only within one currency.
With more than one currency show one headline table per currency and no combined row.
An unsupported metric names its missing column.
Each metric status is ok, n/a, unsupported or no_previous.

## Comparison

The same table for the prior period with the change in absolute terms and percent.
A percent change appears only when both periods clear the volume floor.
Otherwise write "too small to call" with the counts.

## By campaign or channel

One row per group from `--group`.
Flag `low_volume` rows.
Show zero denominators as n/a.

## Platform claims and business results

Platform-claimed conversions by platform, shown side by side and never summed into a total.
Business conversions and revenue where supplied.
Over-claim ratio where both exist, with its definition.

## What the data shows and what it does not

Observations in allowed wording: "coincided with", "consistent with".
For each observation, one line on what data would confirm or reject a cause.

## Flags and skipped rows

Engine flags: low_volume, unequal_periods, partial_period (a warning), mixed_currency, ambiguous_currency_symbol (a warning), currency_unstated (a warning), currency_conflict, spend_revenue_currency_mismatch.
Over-claim ratios: over_claim_conversions and over_claim_revenue, when the business columns exist.
State the `--as-of` date the run used.
Skipped rows by row number with the reason.

## Open questions

Facts the owner of the data can supply.
