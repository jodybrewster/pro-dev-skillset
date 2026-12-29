# Uncertainty and inference

## Start from the estimand

Write the quantity before computing: "the difference in the share of users who place an order within seven days, between those shown the new checkout and those shown the old one, among users who reached checkout in March".
Then the method follows from it.
A vague estimand yields a precise answer to the wrong question.

## Intervals first

- A confidence interval is a range built by a procedure that covers the true value in a stated share of repeated samples when its assumptions hold.
  It is not the probability that the true value is in this particular range.
- Report the point estimate with the interval and the units: "+1.2 points, 95 percent interval from -0.4 to +2.8".
- A p-value says how surprising the data would be if there were no effect and the assumptions held.
  It does not give the chance that the effect is real and it does not give the size.
- Read the interval against the smallest change that would matter to the decision.
  An interval that includes both a useful gain and no gain says the data cannot decide.
- Report effect size in practical terms, not only significance.
  A huge sample makes a trivial difference significant.

## Choosing a method

| Data | Comparison | Common choice | Check |
| --- | --- | --- | --- |
| Two proportions, independent units | Difference or ratio | Normal approximation, exact or Wilson style intervals | Counts large enough in each cell |
| Two means, independent units | Difference | Welch two-sample interval | Skew and outliers; use a bootstrap or ranks when heavy-tailed |
| Paired before and after | Mean of the differences | Paired interval | The pairing is real |
| Several groups | Any difference | Analysis of variance or a regression with group terms | Follow with planned contrasts and adjust for the number |
| Counts over time | Rate difference | Poisson or negative binomial models | Overdispersion |
| Anything awkward | Any | Bootstrap resampling at the independent unit | Enough units; resample users and not rows |

Choose the method before looking at which gives the answer you like.
The bootstrap is a good default for skewed metrics and unusual statistics.
It resamples at the unit that is independent.

## Dependence

Rows from the same user, store, device or day are not independent.
Treating them as independent makes intervals too narrow.
Analyse at the unit level (one value per user) or use methods that account for clustering and report the design effect.
A cluster-level analysis with 6 clusters has 6 data points whatever the row count.

## Power and sample size

Power is the chance that a test detects an effect of a stated size.
It depends on the effect size, the variability, the sample and the error rates.
Use it to plan, never to excuse a null result afterwards.

- Plan: pick the smallest effect worth acting on, estimate variability from history, then derive the sample.
  If the sample is not reachable in a sensible time, change the design: a bigger change, a more sensitive metric, a variance reduction method such as a pre-period covariate or a different question.
- After the fact: report the interval.
  The width of the interval is the honest statement of what the data could resolve.
- Marketing tests have a ready script for the arithmetic in pro-marketing.
  Use it for ad and page tests.
  The reasoning here still applies.

## Many looks

- Every extra metric, segment and look raises the chance of a false positive.
  With twenty independent cuts at the 5 percent level, one false hit is expected.
- Decide the primary metric before the data arrives.
  Treat other cuts as exploratory and label them.
- Adjust for several planned comparisons with a stated method.
- Looking at an experiment daily and stopping when it crosses a threshold inflates false positives.
  Fix the sample size or the stopping rule in advance or use a sequential method designed for it.

## Small samples and rare events

- With few observations the interval is wide.
  Say so and do not narrow it with a model that has not earned it.
- With zero events in n trials the data is still consistent with a rate of a few over n.
  A rule of thumb sometimes written as three over n gives an approximate upper bound at 95 percent; state it as approximate.
- Rare events need long windows and a count-based method.

## Bayesian reporting

A Bayesian interval answers "what is the plausible range given a prior and the data".
It needs a stated prior and sensitivity to it.
It is a valid choice when the team uses it consistently.
Do not mix the language of the two approaches.

## Words to use

| Supported by | Say |
| --- | --- |
| Interval excludes zero, randomised design | "The data show an increase of about X, between A and B" |
| Interval includes zero and useful effects | "The data cannot tell a useful gain from none" |
| Observational association | "Associated with" and "after adjusting for ..." |
| Many cuts, one hit | "An exploratory signal to test" |
| Small sample | "Too few observations to say" |
