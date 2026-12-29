# Forecasting and backtesting

A forecast predicts a quantity over a future horizon from its own history and from other series.
The validation rules are those of time-ordered data with extra care about horizon, gap and what is known at forecast time.
[metrics-and-validation.md](metrics-and-validation.md) gives the general metric rules and [../ml-problem-framing-and-data/leakage-and-splits.md](../ml-problem-framing-and-data/leakage-and-splits.md) the leakage review.
This file adds what forecasts need on top.

## Define the forecast before you test it

Write these down first.
A backtest that skips one of them tests a different question from the one the business asks.

| Item | Question |
| --- | --- |
| Horizon | How far ahead must the forecast be right and is it one number or one per step? |
| Cadence | How often is it produced and at what time of day against data cutoff? |
| Decision | What is done with it (order stock, staff a shift) and what does an over- or under-forecast cost? |
| Information set | At the moment of forecasting, which series and which values are known? |
| Granularity | Per item, per store, per region or total and are the levels summed or forecast on their own? |

## Rolling-origin evaluation

Fit on data up to an origin and forecast the horizon after it.
Move the origin forward and repeat.
This is time series cross-validation in the Hyndman text (see [sources.md](sources.md)).
It gives many forecast errors at each horizon step, which a single holdout does not.

- Use an expanding window when old data still helps and a sliding window when the process changes.
- Make the origin step match the forecast cadence in production.
- Keep a gap between the end of training and the first forecast when the data arrives late. scikit-learn's `TimeSeriesSplit` has a `gap` parameter for this. Check the current signature for your version.
- Report error per horizon step. Error at step 1 says little about error at step 28.
- Keep a final period after all choices are frozen and score it once.
- With few origins, the average error has high variance. Report the spread over origins.

## Baselines

A forecast model is only worth its complexity against these.

| Baseline | Forecast | Use when |
| --- | --- | --- |
| Naive | The last observed value | No strong seasonality |
| Seasonal naive | The value from the same point in the last season | Weekly or yearly patterns |
| Moving average or drift | Mean of recent values or the last value plus the average change | Slow levels or trends |
| Current process | What the planner or the existing system does today | Always. This is the one the business will compare to |

If the model does not beat seasonal naive at the horizons that matter, it does not earn its place.
Say which horizons.

## Metrics

| Metric | Strength | Weakness |
| --- | --- | --- |
| MAE or RMSE in the unit of the series | Easy to read | Cannot compare series with different scales |
| MAPE | Looks like a percentage | Undefined at zero. Skewed with small actuals. Penalises over- and under-forecasting unequally |
| Scaled error such as MASE | Compares series of different scales. A value below one means better than the average one-step naive forecast on the training data | Less intuitive for a business owner. The scale uses training data, so say which |
| Bias (mean error) | Shows a systematic over- or under-forecast | Hides large errors that cancel |
| Pinball loss or interval coverage | Judges quantile or interval forecasts | Needs the quantiles the decision uses |

The Hyndman text states that scaled errors were proposed as an alternative to percentage errors across series with different units (see [sources.md](sources.md)).
Pick the metric from the decision.
Stock-out costs more than overstock: report a high quantile or the bias, not only the mean error.

## Leakage that forecasts invite

- Exogenous variables known only later: a promotion flag entered after the fact, actual weather instead of the forecast weather, a price that was changed after the date. Use the values that were known at the origin or the forecasts of them. If the future covariate is a plan, say how reliable the plan is.
- Features built over the full series: normalisation, seasonal adjustment or a rolling statistic computed with future rows.
- Hyperparameters tuned on the last period and then scored there.
- Imputing a gap with interpolation that looks ahead.
- Calendar effects fitted from a year that includes the test year.
- Revisions: a series that is restated after publication. Backtest on the data as it looked then (vintage data) when revisions matter, otherwise the backtest is easier than the real task.

## Hierarchies and many series

- When forecasts at several levels must add up (store, region, total), say whether the levels are forecast independently and then reconciled or forecast at one level and summed. Check that totals agree.
- A global model across many series (one model trained on all) can help short series and hurts when series behave differently. Compare it with per-series baselines on the weakest series, not only on the average.
- Report error by series group. The head items often dominate an average.

## Intermittent demand

Many zeros break percentage errors and make plain RMSE misleading.
Use a scaled error or a metric made for intermittent series and say what the zeros mean (no demand or stock-out).
A stock-out zero is censored: the series shows the stock, not the demand.
State how censoring was handled.
If it was not handled, the forecast is for sales and not for demand and the report should say so.

## Worked example

Fictional garden-centre chain Moss and Marl forecasts weekly units per SKU for a purchase order placed 6 weeks before delivery.
The notebook shuffles rows into a random 80/20 split and reports a weighted absolute percentage error of 14 percent.
Problems found by reading the code:

- A random split puts weeks from the same season on both sides and the neighbours of every test week sit in training.
- The temperature and rainfall features are the weather that actually fell in the target week while at order time only a seasonal outlook exists.
- Many SKUs show zero sales for weeks in winter, either because the line was out of season or because the shelf was empty. The notebook treats both as zero demand.
- No baseline such as last year's same week.

Corrected plan: rolling origins every week for the last 52 weeks, error reported for the 6-week horizon and for each step before it, scaled error against seasonal naive, weather inputs taken from the outlook issued at each origin and stock-out weeks marked as censored and kept out of the score with the count reported.
The metric is reported separately for the top sellers and the seasonal tail.
Result to report: the model beats seasonal naive on year-round lines and not on the seasonal tail.
The decision (order quantity) uses a service-level quantile and the pinball loss at that quantile is part of the report.

## When evidence is missing

- No horizon given: ask for it. Without it no backtest is valid.
- No statement of what is known at forecast time: ask which inputs exist at order time and reject features that do not.
- Only one holdout number: ask for the rolling-origin results or say the number has no spread and cannot support a promotion.
- A stated improvement with no baseline: ask for seasonal naive and the current process.

## Failure modes

- A random split on a series.
- One origin and one number.
- Error averaged over horizons, so the horizon that matters is hidden.
- MAPE on series with zeros.
- Future covariates taken from the final record instead of the version known at the time.
- Calling censored sales demand.
- A model that never beat seasonal naive being promoted on complexity.
