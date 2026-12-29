# Imbalance and calibration

Rare positives change which metric means something, where the threshold sits and whether the scores can be read as probabilities.
The usual mistake is to treat imbalance as a defect in the data to fix by resampling.
First decide what the scores are used for.
[metrics-and-validation.md](metrics-and-validation.md) covers the metric table and the basic calibration check.
This file covers the choices that depend on the use.

## Decide the use of the score first

| Use of the score | What must be right | Imbalance handling that fits |
| --- | --- | --- |
| Rank cases, act on the top k | Ordering at the top of the list | Anything that improves ranking. Resampling and class weights are allowed. Calibration does not matter |
| Binary decision at a threshold | Precision and recall at that threshold | Move the threshold first. Weights or resampling only if the model ranks poorly without them |
| Probability feeds a price, a reserve, an expected loss or another model | The probability itself | Keep the natural class rate in training data or correct and recalibrate afterwards. Verify with a reliability curve |
| Alert volume is capped | Precision at a fixed volume | Choose the threshold from the cap on a recent period, not from a default |

## Threshold, weights or resampling

| Option | What it changes | Cost | Side effects to check |
| --- | --- | --- | --- |
| Move the threshold | The decision only. The model and its scores are untouched | Cheapest. Needs held-out data to choose it | Reassess when the base rate changes |
| Class weights | The training loss. Scores shift toward the rare class | One parameter | Scores no longer match the true rate. Recalibrate when used as probabilities |
| Undersample the majority | The training set size and the base rate the model sees | Discards data and speeds training | Scores are inflated by a known factor. Information lost on the majority class |
| Oversample or synthesise positives | The training set composition | Can overfit duplicated rows | Must happen inside each training fold only. The scikit-learn pitfalls page says transforms fitted on all data leak. Scores are inflated |
| Gather more positives | Real signal | Slow and sometimes impossible | Check that the new positives come from the same process |

Start with the threshold.
Tune it on validation data separate from the final test set.
scikit-learn describes `TunedThresholdClassifierCV` for this (see [sources.md](sources.md)).
Reach for weights or resampling when a model trained on the natural rate ranks the rare class poorly and say why.
Compare variants by the headline metric at the operating point on the same split, never by accuracy.

## Prior shift and base-rate correction

If training used a changed class rate (by undersampling or weighting) the model's output reflects that rate and not the production rate.
A correction exists for a known resampling ratio: the odds are rescaled by the ratio of the production prior odds to the training prior odds.
Write the correction down with the two rates it uses.
It assumes that the class-conditional feature distributions did not change, only the class proportions.
Check that assumption: it fails when the process that makes positives changes.

If the production base rate drifts over time the correction must follow it, which means the base rate needs monitoring ([../ml-deployment-and-monitoring/drift-and-retraining.md](../ml-deployment-and-monitoring/drift-and-retraining.md)).
When the correction rests on a base rate nobody measured, label it as an assumption.

Often the cheapest route is to recalibrate on a held-out sample drawn at the true rate.
That step handles the rate change and the model's own miscalibration together.

## Calibration

Check calibration when anyone reads a score as a probability.

1. Draw a reliability curve on data the model and the calibrator did not train on. With rare positives use quantile bins so each bin holds enough positives. Show the count of positives per bin.
2. Add a proper scoring rule such as log loss to compare models against a base-rate predictor. Log loss and the Brier score both mix calibration with discrimination (the scikit-learn guide says so of the Brier score). A good value does not prove calibration. The reliability curve and a calibration error are the calibration checks.
3. If calibration is poor, fit a calibrator on held-out data. Platt scaling (a sigmoid) has few parameters and suits small samples. Isotonic regression is flexible and needs more data or it overfits. Recent scikit-learn releases also list a temperature method (see [sources.md](sources.md)). Check which methods your installed version offers.
4. Re-check on a separate set. Calibration must be redone after any change in class weights, resampling or the training window.
5. Report calibration per important slice. A model calibrated overall can be off for a segment, which matters when a price depends on the score.

A calibrated model can still rank poorly and a good ranker can be badly calibrated.
Report both when both matter.

## PR curves against ROC

ROC-AUC measures ranking over all positive-negative pairs, so a huge pool of easy negatives keeps it high.
Precision-recall curves track what the team feels: how many of the alerts are real.
Report PR-AUC (average precision) beside a fixed-threshold or fixed-volume number.
scikit-learn documents that its average precision is not interpolated.
So compare average precision only between runs that used the same implementation.
PR-AUC depends on the base rate, so it cannot be compared between datasets with different rates without saying so.

## Uncertainty with few positives

With 30 positives in a test set, a recall of 0.80 has an interval that is wide.
Give an interval on every rate computed from a small count.
Bootstrap by entity, not by row, when entities repeat.
For a rare slice, report the count of positives, not only the number of rows.
If two models differ by less than the interval, say the data does not separate them.
Never say "recall improved" from a difference inside the interval.

## Worked example

Fictional appliance maker Tidewick sets a reserve on each extended warranty it sells equal to the predicted claim probability times the average repair cost.
Finance sums the reserves per quarter as the cash it must keep aside.
Claims inside the first year are rare.
A data scientist set `class_weight` on the claim class to 25 times the other class so the model would stop ignoring it and the offline AUC looks good.

Diagnosis: the weighted scores sit far above the real claim rate. Every reserve figure and the quarterly sum are too high.
Ranking is fine, which is why AUC looks good.
Options and the constraint that decides:

- Move the threshold: does nothing for a reserve that needs the probability itself and is rejected.
- Correct the odds by the weight of 25: workable if the claim rate is stable. The weight and the assumed live rate must be written down. The shift from weighting is only approximate.
- Retrain at the natural rate or recalibrate on a recent held-out month: preferred, because it also fixes any miscalibration the model had and needs no assumption about the weight.

Verify with a reliability curve on a recent period using quantile bins and compare the predicted sum with the claims that actually landed.
Use log loss against the base-rate-only predictor to compare candidates, not to certify calibration.
Report the calibration per product line because the reserve is set by line.

## When evidence is missing

- Unknown use of the score: ask what decision the number feeds. That fixes the metric, the threshold rule and whether calibration matters.
- Unknown base rate in production: say the correction cannot be stated and name how to measure it.
- A claim of "recall of 0.9" with no count of positives: ask for the count and the interval.

## Failure modes

- Oversampling before the split.
- Reading a score as a probability after weighting or resampling.
- Choosing the threshold on the final test set.
- Reporting ROC-AUC or accuracy as the headline for a rare outcome.
- Fixing a calibration problem by resampling again.
- Recomputing a PR-AUC on a different base rate and calling the difference an improvement.
