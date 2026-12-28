# Incrementality: choosing and designing the test

## When it is worth testing

Test when a budget decision is large, the channel's reported return is hard to believe or cannot be separated from organic demand and the business can wait for the answer.
Brand search, retargeting and any channel that mostly reaches existing customers are the usual suspects because they harvest demand that was already there.
Do not test a channel too small to detect an effect: say the test cannot answer the question and use cost per business order trends instead.

## Methods

| Method | How | Good for | Limits |
|---|---|---|---|
| Platform conversion lift | the platform holds out a share of eligible users and compares | audience channels with user-level randomisation | the platform grades its own work, minimum spend and duration apply, availability varies |
| Geo holdout | stop or reduce ads in matched regions and compare with regions that continue | channels that cannot randomise users, offline outcomes | few regions give little power, spillover across borders, region differences |
| Geo test with synthetic control | build a weighted blend of untreated regions to match pre-period trends | when no single match exists | needs a stable pre-period and an analyst |
| Pause or reduce test | switch the channel off or down for a period in all regions | brand search, simple accounts | time confounded: needs a stable baseline and a read of seasonality |
| Randomised audience holdout | an ad platform split test at user level | creative or audience questions | not a channel causal test unless it holds out ads entirely |
| Matched-market difference in differences | compare change in treated against change in control | simple geo reads | parallel trends must hold |

## Designing a geo holdout

1. State the question and the metric: incremental orders or revenue, measured from the backend, not the platform.
2. Choose units: states, regions or metro areas, with enough of them.
   With under about a dozen regions, power is usually poor: say so and size it.
3. Check the pre-period: at least several months of daily or weekly backend outcomes by region, with no large shifts.
   Match regions on level and trend, not only size.
4. Assign treated and control: random within matched pairs, not by choice.
5. Duration: at least two full conversion cycles plus a washout and not across a major promotion or holiday.
   Conversion lag means the final days undercount: extend the read window.
6. Size the effect: the power of the test depends on regional variation, the number of units and the size of the true effect.
   A rough check: the pre-period week-to-week noise in the outcome against the lift you would act on.
   If the noise is larger than the lift, the test cannot see it.
7. Spillover: ads in control regions through national media, people moving between regions, online sales to either.
   State how it is handled.
8. Pre-register the analysis: metric, window, method, the decision for each outcome.
9. Read with an interval: report the incremental effect and its uncertainty, then convert to incremental cost per order and compare with break-even from `unit-economics`.

## Brand search pause test

The question is how many brand search orders would have come through organic results or other channels anyway.
Design: pause or cut brand ads in a set of regions or for a period, track backend orders, organic brand clicks and competitor presence.
Pitfalls: competitors bidding on your brand during the pause, a pause on a weak baseline week, a seasonal move in the same window and organic listings that do not fill the gap on mobile.
Report the recaptured share and the net lost orders.
Do not conclude brand search is worthless from a flat total in a short test with wide uncertainty.

## Reading a result

- An effect inside the uncertainty is not zero: it is unknown at this precision.
- A single test is one estimate for one period: do not apply it forever.
- Convert the result to incremental ROAS or CPA, compare with break-even and with the platform figure to get an adjustment factor for that channel and period only.
- Document the test for the next one: design, dates, result, interval.

## Calibration

Experiment results are the best input for calibrating attribution and mix models.
A model that disagrees with a clean test is wrong in that dimension: adjust the model, not the test.

## What to hand back

The method chosen and why a cheaper one does not work.
Units, duration, metric, sizing assumption, stop rule, owner and the decision rule for each outcome.
If the test cannot be powered, say so and propose the next best evidence.
