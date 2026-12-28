# Diagnosis guardrails

## What counts as evidence

Each check resolves to Pass, Fail, Unknown or Not applicable.
Health is the share of verified checks that pass.
Evidence coverage is the share of applicable checks that could be verified.
Unknown lowers coverage and never health.
A failed or missing source is excluded and never counted as zero.
When coverage is under 60 percent give no overall grade and call the audit partial.
Write MISSING for an input you do not have and never estimate it.

## Confounder checklist

Run each item against each movement and write found, not found or unknown.

- Budget or bid change in either period.
- Creative launched, paused or edited.
- Tracking or tag change, consent banner change, import job failure.
- Seasonality, holidays, paydays and weekday mix.
- Learning phase after an edit.
- Auction or competitor mix, new placements, match type drift.
- Conversion lag: the last days undercount.
  The engine raises `partial_period` when the latest date is within 3 days of the `--as-of` date.
- Attribution window or counting rule change.
- Price, offer or stock change on the site.
- Landing page deploy or outage.
- Platform default changes nobody on the team made.

A metric that moved the day after an edit is consistent with that edit.
It is not proof.

## Baselines

One period against one period is not a trend.
Compare with the earlier 6 to 8 periods.
Inside that range is normal variance.
Outside it, or three periods moving the same way, is a movement.
Spend, tracking and broken-page problems are facts and need no baseline.

## Volume

State volume in counts.
Defaults: under 100 clicks or under 10 conversions is too small to call.
Fatigue needs at least 30 clicks in the peak period.
Show the counts next to every rate.

## Recommendation safety

- Never recommend pausing on a fixed CPA multiple.
- Never invent negative keywords without a search-terms report.
- Never move money.
  A change is a draft for the account owner: current state, proposed change, expected effect, rollback.

## Fatigue notes

Compute CTR from summed clicks and impressions per period.
Pick the peak as the best earlier period with at least 30 clicks.
The two-proportion test between peak and recent is a rough noise screen only.
Impressions repeat to the same people, so it overstates significance.
Because the peak is chosen as a maximum, use a strict bar such as z at or below -2.5.
Label results too little data, campaign-wide drop, sudden drop or watch.
Do not output a 0-100 score.

Adapted from coreyhaines31/marketingskills skills/ads/references/audit-guardrails.md (52e78c7), MIT, Copyright (c) 2025 Corey Haines.
Adapted from Insightful-Pipe/marketing-skills skills/ad-creative-fatigue-detector (efba88b), MIT, Copyright (c) 2026 InsightfulPipe.
