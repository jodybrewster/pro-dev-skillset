# Pacing and forecasting

## Pacing

Pacing answers "will we spend the budget by the end of the period".
Run `pacing` with the budget, days, spend to date and the last several daily spends.

Reading it:

- Straight-line expected spend is only a reference: most plans are not flat.
  A planned ramp, a promotion week or a weekday-heavy budget makes the line wrong.
  If a plan shape exists, ask for it and compare against the plan, not the line.
- Under 3 days elapsed, a run rate is noise.
  Under one full week, weekday effects dominate.
  The script says so.
- Project from the recent run rate and the average to date and show both.
  If they differ much, the run rate is changing and the cause matters: a budget edit, a bid change, a paused item or a seasonal move.
- Required daily from here is arithmetic.
  Whether the platform can deliver it is a separate question: demand limits, audience size and bids bound delivery.
- Platforms may spend more than the daily budget on some days and less on others, within vendor rules on how far a day can exceed and a monthly cap: read the vendor documentation for the platform in use.
  A day over the daily budget is not by itself a fault.

Under-pacing causes: budget limited by bid or target that is too tight, a small audience, narrow targeting, disapproved ads, a payment problem, a low quality rank, seasonal demand.
Over-pacing causes: a budget increase, a broad match expansion, a new campaign, a promotion spike, a shared budget across campaigns.
These are hypotheses until the delivery data and change history are checked.

## Forecasting

A forecast needs a model and a range.
Simple method: spend is budget times pace, clicks are spend divided by CPC, conversions are clicks times conversion rate, revenue is conversions times order value.
Use the recent stable period for each rate, not the best period.
State each assumption beside its figure.
Give three cases from rate ranges seen in the data (for example the 25th percentile, median and 75th percentile of the last 8 weeks).
Do not use industry benchmarks as inputs unless the owner supplies them.

Scaling is non-linear: doubling spend rarely doubles conversions, because the marginal click is dearer.
If spend history across levels exists, use it to estimate a response curve; with little history say the forecast above current spend is unreliable and propose a staged increase as an experiment.

Seasonality: ask for the same weeks last year and for planned events.
With under a year of data, seasonal terms cannot be estimated: say so.
Conversion lag: the forecast for the last days is incomplete: use the lag curve from the person's own history to complete it, or say it is not completed.

A forecast presented as a single figure, with no range, is a failure.
Say what would make it wrong: the assumptions that carry the most weight.
