# Marketing mix modelling: what it is and when it is appropriate

## What it does

A mix model regresses a business outcome (sales, leads) over time on spend by channel and controls (price, promotions, seasonality, macro events), with transformations for delayed effect (adstock) and diminishing returns (saturation).
Output: estimated contribution of each channel, response curves and a budget allocation suggestion.
It uses aggregate data: no user-level identifiers, so it fits privacy limits.

## Readiness checklist

Ask each question.
Three or more "no" answers mean the model will not be reliable.

1. At least two years of weekly outcome and spend data, or equivalent granularity, so seasonality can be separated from channel effects.
2. Meaningful variation in spend by channel over time: a channel that was always on at the same level cannot be separated from the baseline.
3. Several channels, offline media or long delayed effects, where simple attribution cannot see the picture.
4. Spend large enough for the channel's effect to exceed the noise in the outcome.
5. Known events documented: promotions, launches, price changes, outages, competitor actions.
6. Someone to own the model, run it again each quarter and challenge it.
7. Experiments available for calibration, or the willingness to run them.

## When not to use it

- A single channel or two channels with steady spend.
- Under a year of data.
- Spend that moved together across channels so effects cannot be separated (collinearity).
- A question that needs a fast answer on a small change: a test is faster and cheaper.
- A need for ad-level or audience-level answers: a mix model works at channel level.

## Typical failure modes

- Overfitting: more parameters than the data supports, so a perfect fit means nothing.
  Check out-of-sample error on a holdout period.
- Collinearity: two channels always scale together, so credit between them is arbitrary.
- Missing controls: a promotion period credited to a channel.
- Unstable results: the same data gives different channel rankings with small changes in priors or settings.
  Report the uncertainty interval and run sensitivity checks.
- Saturation assumed from the model's form and not from data.
- Presenting model output as fact: it is an estimate with a wide interval.

## Using it well

- Treat results as hypotheses to confirm with experiments before large reallocations.
- Calibrate with lift or geo tests on the channels with the largest uncertainty.
- Refresh on a cadence: the response curves drift.
- Pair with a faster tactical read (platform and backend trends) for weekly decisions.
- Keep to aggregate data: this needs no personal data.

## Tools

Open-source mix model frameworks exist from large platform vendors and the open-source community.
Choosing one is a decision for an analyst: this plugin does not build or run a model and installs none.
Name the question, the data needed and the readiness answers and hand the build to the person or team who will own it.
