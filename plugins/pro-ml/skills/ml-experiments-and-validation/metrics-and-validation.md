# Metrics and validation

## Tie the metric to the decision

Start from the framing note: the action, its capacity and the cost of each error.

| Situation | Headline metric | Notes |
| --- | --- | --- |
| A fixed number of cases can be acted on per period | Precision at k (or recall at k) with k set to the capacity | Ranking quality at the cutoff the business can use |
| Missing a positive is costly, false alarms are cheap | Recall at a precision floor the owner accepts | Name the floor |
| False alarms are costly | Precision at a recall floor | Name the floor |
| Rare positives, any threshold | PR-AUC beside a fixed-threshold metric | ROC-AUC can look strong when negatives dominate |
| Scores are used as probabilities (pricing, expected loss) | A proper scoring rule such as log loss or Brier score, plus a calibration check | Ranking metrics ignore calibration |
| Regression or forecast | Error in the unit the business uses, against the naive forecast | State how over- and under-prediction differ in cost |

Accuracy is rarely the headline.
It is fine on balanced classes where every error costs the same and the person should say so.

## Threshold

A threshold is a decision, not a default.
Choose it on validation data from the error costs or the capacity, then report the metrics at it.
scikit-learn describes `TunedThresholdClassifierCV` for tuning a threshold with cross-validation in recent versions (see [sources.md](sources.md)).
Tune it on data separate from the final test set.
Record the threshold with the model, because a retrained model needs a new one.

## Calibration

When a score of 0.3 should mean about 30 percent of such cases are positive, check it.
Use a reliability diagram and a proper scoring rule.
scikit-learn documents calibration curves and calibration wrappers and notes that the Brier score mixes calibration with discrimination, so do not read it alone as a calibration measure.
If calibration is poor, calibrate on held-out data separate from the test set and re-check.
Reweighting or resampling for imbalance shifts scores, so check calibration after those too.

## Cross-validation done right

- Use the split from the framing note: time-ordered folds for the future, group folds for new entities.
- Put every learned transform inside the pipeline that is cross-validated.
- Use an inner loop for tuning and an outer loop for the estimate when both are needed (nested).
- Report the mean and the spread across folds, not the best fold.
- Do not use cross-validation scores to pick a model and then report those same scores as the final estimate.
- Keep one final holdout, scored once, after the choices are frozen.
- Check the folds are large enough for the rare class to appear in each.

## Comparing two models

- Same data version, same split, same metric code.
- Paired differences per fold or per period.
- A difference smaller than the spread across folds or seeds is not shown.
- Report the baseline in the same table.
- If the numbers were not measured in this repo, do not quote them.

## Uncertainty

For a small test set or a small slice give an interval.
A bootstrap over entities (not rows, when entities repeat) is a common choice.
State the method and the number of resamples.

## Offline versus online

An offline gain is a hypothesis about production.
Check it with a shadow run or an experiment when the cost of being wrong is high.
`ml-deployment-and-monitoring` covers shadow and canary releases.

## What to write down

- Headline metric, definition and code location.
- Threshold and how it was chosen.
- Spread across folds or seeds.
- Baselines on the same split.
- Calibration result, if scores are used as probabilities.
- Final test result and the date it was scored.
