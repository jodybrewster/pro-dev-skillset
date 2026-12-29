# Diagnosing model problems

Use this when a model disappoints: the score is lower than hoped, it fell between two runs, it is far better offline than in production or the gap between training and validation looks wrong.
The aim is to find the cause from evidence before anyone changes the algorithm.
Most "the model is bad" reports are a split, label, data or metric fault.
The Google Rules of ML guide makes the same point: look for patterns in measured errors and test on data after the training period (see [sources.md](sources.md)).

## Order of work

Do the cheap checks that can invalidate everything else first.

1. Is the number real? Rerun from a clean checkout with the same seed and data version. If the score moves by more than the run-to-run spread, stop and fix reproducibility ([reproducibility.md](reproducibility.md)).
2. Is the metric the right one for the question? A drop in accuracy can be a rise in the positive rate, not a worse model.
3. Is the split right for how the model is used ([../ml-problem-framing-and-data/leakage-and-splits.md](../ml-problem-framing-and-data/leakage-and-splits.md))?
4. Is the label right? Read 30 rows with their labels beside the raw evidence.
5. Only then look at the model: capacity, regularisation, features.

## Symptom to evidence to likely cause

| Symptom | Evidence to gather | Likely causes in order of how often they are the fault | Check that separates them |
| --- | --- | --- | --- |
| Validation score far above anything plausible | Top features by importance and by permutation; baseline score on the same split; the split code | Leakage (target, time, group, duplicate), then a trivial class balance, then a real strong signal | Drop the top feature and rescore. Rescore on a later period. Group the split by entity |
| Train score high and validation low | Learning curve (score against training size); fold spread; how validation was drawn | Overfitting, a validation set from a different distribution, a group or time effect that the training split lets the model memorise | Train on a smaller feature set. Compare a random split with a grouped one: a large difference points to memorised entities |
| Both train and validation low | Baseline score; label noise estimate; feature coverage | Too little signal in the features, label noise, a target defined badly, an underpowered model | Fit a much more flexible model on a small sample. If it cannot fit even the training sample, the features lack signal or labels are inconsistent |
| Score fell between two runs | Data version, code version, seed, library versions and the split cut dates for both runs | New data period, upstream schema change, a changed split, a library default change | Run the old code on the new data and the new code on the old data. The change follows the data or the code |
| Offline good, online poor | Logged serving features against training features for the same ids; label definition used online; population actually scored | Training-serving skew, a different population, a feedback loop, delayed labels read as zero, a threshold that changed | Replay logged serving rows through the training pipeline and compare features and scores ([../ml-deployment-and-monitoring/skew-and-incident-diagnosis.md](../ml-deployment-and-monitoring/skew-and-incident-diagnosis.md)) |
| Good on average and poor on one slice | Slice sizes and intervals; slice by time, source system, region and entity age | A small slice with a wide interval, a different upstream source, a feature missing for that slice | Interval first. A point estimate on 40 rows is not a finding |
| Precision fine and recall collapsing as volume grows | Score distribution by week; share above the threshold | Prior shift, a calibration drift, a threshold fitted on a different base rate | Plot predicted positive rate against actual positive rate over time |
| Metric differs between libraries or people | Metric code on both sides; averaging mode; tie handling; positive class definition | Macro against micro averaging, an inverted positive class, a different rank cut | Compute one case by hand on ten rows |

## Learning curves

A learning curve plots the validation score (and the training score) against the number of training rows.

- Validation still rising at the largest size: more data would help, so check what labelling costs before changing the model.
- Both curves flat and close: more data will not help. The features or the labels limit the score.
- Training high and validation far below: variance. If validation is still rising with size, more data helps. If validation has flattened, more rows will not close the gap. Try regularisation or fewer features and look for entities memorised across the split. A bigger model will make it worse.
- Training itself low: bias. A richer model or better features can help, but first rule out label noise.

Use the same split rules as the final evaluation.
A learning curve drawn on a leaky split shows a healthy model and teaches nothing.
Draw the curve with time-ordered subsets when the model predicts the future.

## Red herrings

These are plausible, common and wrong.
Do not act on them until the checks above pass.

- A dominant feature in the importance plot. It is a signal to run the leakage review, not a verdict. It may be a real driver such as prior late payments. Remove it and see whether the validation score collapses to the baseline: if it does, read how the feature is built.
- Class imbalance as the cause of poor precision. Imbalance changes the metric you should use and the threshold. It rarely explains a model that is far better offline than live. A rate shift between training and serving can.
- Hyperparameters. A gap of several points between random-split and time-split scores is not tuned away.
- A new algorithm. Replacing the model while the label is noisy changes the noise level the model fits, not the noise.
- Seed variance blamed for a real regression. Measure the spread over seeds first. If the drop is outside it, the cause is elsewhere.
- Data drift alarms. Input drift does not prove a quality drop and quality can drop without input drift.

## Worked example

Fictional company Marlowe Parcels predicts which parcels will miss their delivery window.
The notebook reports a validation AUC far above what the operations lead thinks is plausible.
Feature importance shows `depot_scan_count` far ahead of everything else.

Wrong move: tune the model or drop the feature without reading it.
Right sequence:

1. Reproduce: the score repeats within the seed spread.
2. Read how `depot_scan_count` is built: it counts scans up to the delivery date, so it includes scans made after the prediction time. This is time leakage in the feature, not an unusually good feature.
3. Rebuild it with scans before the prediction timestamp and rescore with a time split.
4. Report the new score beside a baseline of "late last week on this route" and state the cut dates.

Had the feature been built correctly, the drop test would have shown a modest loss and the importance would have been a real driver.
The test costs ten minutes, so run it before debating the cause.

## When evidence is missing

Ask for the smallest thing that rules a cause in or out.

- No split code or notebook order: ask for the file. Say that no conclusion about the score is possible without it.
- No baseline: ask what the current process achieves. If nobody knows, compute a majority class or a last-value baseline and say it is a stand-in.
- Only an aggregate number: ask for the score per fold, per period and per slice with row counts.
- A report of "worse in production" with no logged serving features: say the cause cannot be separated from the data you have, name the logging that would separate it and stop.

State what you checked and what stays open.
Do not name a cause you did not test.

## Failure modes

- Changing the model before checking the split and the label.
- Treating a feature importance ranking as proof of either leakage or signal.
- Diagnosing from one run with no spread.
- Reading a small slice's point estimate as a finding.
- Fixing the symptom in a threshold when the base rate shifted.
- Declaring a cause that was not tested.
