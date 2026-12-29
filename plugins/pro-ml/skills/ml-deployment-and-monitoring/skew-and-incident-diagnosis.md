# Skew, silent failures and incident diagnosis

Use this when a live model behaves differently from its validation or when its outputs change and nobody knows why.
[drift-and-retraining.md](drift-and-retraining.md) names the layers of monitoring.
This file is the working procedure: how to prove or rule out training-serving skew, how to watch quality when labels are late and how to run an online comparison without fooling yourself.

## Training-serving skew

Skew is a difference between the features the model trained on and the features it receives live for the same entity at the same moment.
The Google Rules of ML guide recommends logging features at serving time, reusing training code in serving and measuring the difference (see [sources.md](sources.md)).

Common sources:

| Source | Example | How it shows |
| --- | --- | --- |
| Two code paths | Training in a notebook, serving in a service that reimplements the feature | Same entity, different value |
| Different freshness | Training reads a table as of the label date, serving reads the current row | Live values are more recent than any training value |
| A join to a mutable table | A customer tier joined as it is now rather than as it was | Training sees the future state |
| Encoding mismatch | A category list rebuilt on each run, so integer codes differ | Scores shift for a few categories |
| Missing value handling | Training fills with the median, serving passes null or zero | A spike at the fill value in the live histogram |
| Units and time zones | Pounds against kilograms, local against UTC | Distribution shifted by a constant factor or offset |
| Population | Training saw only reviewed cases, serving sees all | Live score distribution differs from validation |

### Replay test

1. Log serving features and scores with an id and a timestamp for a sample of live requests.
2. Rebuild the same features from raw data with the training pipeline, as of the same timestamps.
3. Compare per feature: fraction of rows equal within a tolerance, then the shape of the differences.
4. Score the rebuilt features with the same model and compare to the logged scores.

Read the result:

- Features match and scores match: serving is faithful. Look at the population or the labels.
- Features differ for one or two columns: the diff points at the code path or the source.
- Features match and scores differ: the model artefact or the preprocessing object in serving is not the one trained.

If features were never logged at serving time, say the skew test cannot be run and name the logging that closes the gap.
Do not infer skew from a worse score alone.

## Silent upstream changes

A model fails slowly when its inputs change meaning without an error.

- A feed that stops updating, so a feature freezes at its last value.
- A renamed or reordered column in a file the pipeline reads by position.
- A unit change, a currency change or a new default.
- A new category that the encoder maps to "other".
- A deduplication rule that changed, which changes counts.

Checks that catch these cheaply, in the order they pay off:

1. Freshness per input: the max timestamp against the expected one.
2. Schema: column names, types and order.
3. Row count against a typical range for the day and weekday.
4. Null rate and constant-value rate per feature.
5. Range and unit checks: min, max and quantiles against the history of the feature.
6. New category share.

Each check names an owner and the action.
A check that fires every day is deleted or fixed.

## Monitoring when labels are late

Quality cannot be measured until outcomes arrive.
Meanwhile use signals that move before labels do and say they are proxies.

| Signal | What a change suggests | What it cannot prove |
| --- | --- | --- |
| Input drift per feature | Population or pipeline change | Quality loss. Drift can be harmless |
| Score distribution and the share above the threshold | Population change, a model change or a bad feature | Which of those |
| Predicted positive rate against the expected rate | Prior shift or calibration problem | Quality at the top of the list |
| Disagreement with a simple rule or with the previous model | A change in behaviour worth reading | Which side is right |
| Sampled manual labels | Real quality on a small sample | Quality overall, if the sample is not random |
| Proxy outcomes (an early event that correlates with the label) | Early direction | The final label |

Join predictions to outcomes by prediction id when labels land and compute the headline metric on matured cohorts only.
A cohort younger than the label delay has positives that have not happened yet, so its recall looks bad for no reason.
Watch selection: if only acted-on cases get a label, the measured quality is biased by the model's own decisions.

## Model-degraded runbook

Order matters: the cheap and common causes come first.

1. Scope. When did the change start, which model version and which segments? Compare to the release log, the data deployment log and holidays.
2. Is the measurement itself broken? Check the label join, the metric code and the cohort maturity. Many "degradations" are a late-label artefact.
3. Layer 1: upstream freshness, schema, row counts, null rates, errors and latency.
4. Release: was a model, a threshold, a feature or a config changed? If yes and harm is likely, roll back first and investigate afterwards.
5. Inputs: per-feature drift against the reference window, starting with the top features.
6. Skew: run the replay test on a sample from before and after the change.
7. Population and prior: did the mix of cases or the base rate change? Compare calibration on matured cohorts.
8. Feedback: did the model's own past decisions change who gets scored or labelled?
9. Only now consider concept change and a retrain and run the retrain through the full promotion path.
10. Write down the cause, the check that would have caught it and the owner.

Rollback to a previous version is a safe first move when the previous version's inputs still exist.
It is not safe when the features changed shape, because the old model may now read broken inputs.

## Online experiments for models

An offline gain is a hypothesis.
A controlled online comparison tests it.

- Randomise at the unit the decision acts on (the user, the account or the store) and keep the unit fixed across the test. Randomising per request can show one person both versions.
- Pre-register the headline metric, the guardrail metrics, the minimum effect worth acting on and the stop rule. A decision rule written after peeking is not a test.
- Size the test from the baseline rate and the effect you need to detect. A statistical calculator or a power function is fine. Never write an assumed rate as if it were measured.
- Do not stop early because the curve looks good. Repeated looks inflate false positives unless the method accounts for them.
- With delayed labels, the test must run long enough for outcomes to mature. A short test measures proxies.
- Interference: if treated units affect control units (shared inventory, marketplaces, a shared queue), randomise by cluster or use a switchback design.

### Sample ratio mismatch

Check the split before the metrics.
If the experiment was set to split traffic 50 to 50 and the observed counts differ by more than chance allows, the assignment or the logging is broken and the results are not trustworthy.
Test it with a chi-square test on the counts at a strict threshold, as the experimentation literature recommends (see [sources.md](sources.md)).
Typical causes: a filter applied after assignment that removes more of one arm, a crash or a slow path in one arm that loses events, bot filtering that differs by arm and a rollout that changed the allocation partway.
If the ratio fails, find the cause before reading any metric.

## Worked example

Fictional company Quillmoor Energy has a model that predicts which meter readings need a manual check.
Two weeks after a release the check team says the model "has gone bad".
The dashboard shows a drift alert on `reading_kwh` and a fall in recall.

The drift alert is correct: it caught a real unit change.
The sequence:

1. Scope: the fall started the day after a billing-system migration, not the day of the model release.
2. Measurement: the recall dashboard uses labels from the check team and the migration changed how they file results, so late cohorts have fewer labels filed. The label join is the first suspect.
3. Layer 1: the freshness and schema checks pass.
4. Inputs: `reading_kwh` shifted by a constant factor from the migration day. The new system reports in watt-hours for one meter type.
5. Replay: training features rebuilt from raw match the logged serving values, so serving is faithful to the code.
6. Conclusion to state: a unit change upstream for one meter type and a separate change in label filing. Both need an owner. The model's live output is degraded for that meter type because it reads the wrong units. The weaker recall figure mixes that with the label-filing artefact. The model's trained behaviour is not shown to be worse.
7. Action: convert at the source and add a range check on that feature. Recompute recall after the label filing is repaired. Do not retrain on the shifted data.

## When evidence is missing

- No logged serving features: say skew cannot be tested and what to log.
- A claim of degradation with no date: ask when it started and what else changed that day.
- A recall figure from cohorts younger than the label delay: say the figure is not yet measurable.
- An A/B result with no assignment counts: ask for them and run the ratio check first.

## Failure modes

- Retraining on the drifted data without finding the cause.
- Rolling back to a model that cannot read the new inputs.
- Reading a drift alert as a quality loss.
- Computing recall on cohorts whose labels have not matured.
- Randomising per request and showing one person both arms.
- Reading metrics from an experiment that fails the ratio check.
- Deleting the drift alert that was right.
