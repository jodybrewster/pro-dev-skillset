# Designing a test that can answer the question

## Start from the decision

Ask what the person will do with each outcome.
If the answer to "what if it wins" and "what if it loses" is the same action, do not test: decide.
Write the smallest lift worth acting on (the minimum detectable effect) from economics, not from what the test can detect.
A change that must raise conversion rate by 2 percent relative to pay for itself needs a test sized for 2 percent, which is usually impractical: then the honest plan is to ship on judgment and monitor, or to test a bigger idea.

## Inputs for the sizing

| Input | Source | If missing |
|---|---|---|
| Baseline rate of the primary metric | the person's own recent data for the same page, audience and period | ask: never use a benchmark |
| Minimum detectable effect | the economics, or a decision threshold the owner states | ask the owner for it, offer a few sizes and show their cost in days |
| Alpha | convention 0.05 two-sided | use it, state it |
| Power | convention 0.8 | use it, state it |
| Traffic | daily eligible visitors to the tested surface | ask |
| Variants | count | adjust alpha for the comparisons |

Run `power` with these.
The result is visitors per arm, total visitors and days at the stated traffic.

## Reading the sizing

- Under 14 days: run at least two full weekly cycles anyway, so weekday mix is covered and the novelty bump fades.
- Over about 8 weeks: the test is probably too small an effect for the traffic.
  Options: a bigger change, a higher-rate metric earlier in the funnel (add-to-cart instead of purchase, with the trade-off stated), pooling similar pages or deciding without a test.
- Rates below about 1 percent need very large samples: measure a proxy with more events only if the proxy is known to move the real outcome.
- More variants dilute traffic and raise the bar: two arms with a good hypothesis beat five arms with guesses.
- Run the test at the same time for every arm, never sequentially before and after: a before and after comparison is not an experiment.

## Choosing the unit of randomisation

- Users or cookies for page tests, so one visitor sees one version.
- The platform's own split tool for ad creative and audience tests, because it prevents the same person landing in two arms and removes auction interference that a manual duplicate does not.
- Geographies or time blocks for channel tests: see `measurement-strategy`.
- A manual duplicate of an ad set is not a clean split: delivery is not equal and audiences overlap.

## Stopping rules written before the test starts

Write down: the primary metric, the sample size per arm, the earliest stop date, the number of planned looks and the decision rule.
Either read once at the planned sample, or use a sequential method with bounds set before the start.
The script supports one planned look or a Pocock bound for 2, 3, 4, 5 or 10 equal looks at alpha 0.05 and a Bonferroni split for other counts.
Peeking without that plan gives a false positive rate far above 5 percent: see [reading-results.md](reading-results.md).

## Variance reduction and pre-checks

- An A/A check (two identical arms) before a high-stakes program confirms the split and tracking are sound.
- Pre-period data on the same units can reduce variance a lot, but the method needs care: describe it, do not improvise it and ask for a specialist when it matters.
- Check that the primary metric fires identically in every arm: a tag that exists in one page version only is the commonest cause of a fake winner.

## Test brief template

Hypothesis, single change, primary metric with its denominator, guardrail metrics, baseline rate and its source, minimum detectable effect and why, alpha and power, visitors per arm, days, planned looks, decision rule, rollback.
Mark every unknown as MISSING and do not fill it from a benchmark.
