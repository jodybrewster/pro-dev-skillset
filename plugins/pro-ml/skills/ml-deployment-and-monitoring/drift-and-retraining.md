# Drift, monitoring and retraining

## Three layers of monitoring

1. Pipeline health: jobs ran, row counts, null rates, schema, freshness of upstream tables, latency and errors.
   Generic dashboards and alerting are `pro-platform`.
2. Input and output drift: distributions of features and scores against a reference window.
3. Outcome quality: the headline metric from validation, computed as labels arrive.

A published guide notes that silent failures, such as a table no longer being updated, degrade a model slowly (see [sources.md](sources.md)).
Layer 1 catches those first.

## Kinds of change

- Data drift: the input distribution shifts (a new product, a new region, a changed upstream field).
- Concept drift: the relationship between inputs and the outcome changes (customers behave differently).
- Label shift or prior shift: the class rate changes.
- Upstream change: a unit, an encoding or a definition changes without notice.
- Feedback loop: the model's actions change the data it later sees.

Data drift does not always hurt quality.
Concept drift can hurt with no visible input drift.
That is why layer 3 matters.

## Drift checks

- Pick the reference window (the training data or a recent stable period) and write it down.
- For numeric features compare distributions with a stated statistic, such as a population stability index or a two-sample test.
- For categorical features compare category frequencies and watch for new categories.
- Track the score distribution and the share above the threshold.
- Track missingness and out-of-range counts.

Drift thresholds are not universal.
Set a starting threshold from the feature's own history, label it a starting point and review it after the first alerts.
Check the documentation of any monitoring library you use for the tests it offers.
Each alert needs an owner and an action or delete it.

## Delayed labels

- Record the label delay at framing.
- Join predictions to outcomes by prediction id once labels land and compute layer 3 on matured cohorts only.
- Until then monitor layers 1 and 2 and say that quality is unmeasured.
- Sample cases for early manual labelling when the delay is long and the stakes are high.
- Watch for selection effects: if only acted-on cases get labels, the measured quality is biased.

## Retraining triggers

| Trigger | Good for | Risk |
| --- | --- | --- |
| Schedule | Stable data, cheap retraining | Retrains when nothing changed and when the data is bad |
| Drift alert | Fast-moving inputs | Retrains on a transient spike |
| Quality drop on matured labels | Slow labels with clear metrics | Reacts late |
| New data volume | Data-hungry models | Adds data without new information |
| Manual | High-stakes models | Forgotten |

Often a mix is right: scheduled review, drift as a prompt to look and a quality drop as a trigger to act.

## Retraining risks

- Learning from bad or poisoned recent data or from a broken upstream feed.
- Learning from the model's own decisions, so errors reinforce themselves.
- A retrained model that is worse on slices the old one handled.
- Threshold and calibration shifting after retraining.
- Silent change of behaviour for users.
- Losing reproducibility if the data snapshot is not versioned.

A retrained model goes through the same path as a new one: reproducible run, comparison with the incumbent on the same split, slice and group checks, registry, shadow or canary.
Never wire retraining straight to production promotion without those gates.
If automation promotes, give it the same pass conditions a person would apply and an alert on every promotion.

## Incident response

1. Check layer 1 first: upstream data, schema, freshness.
2. Compare the current inputs with the reference window.
3. Check recent releases and feature code changes.
4. If harm is likely, roll back or switch to the fallback, then investigate.
5. Record the cause and add a check that would have caught it.

## Ownership

- One named owner per model and per feature column.
- A review cadence for alerts and thresholds.
- A retirement rule: who decides when a model is switched off and what replaces it.
