---
name: ml-experiments-and-validation
description: Use to run and judge predictive ML experiments - "reproducible training run", "set the random seed", "MLflow experiment tracking", "which metric should we use", "precision recall at a threshold", "PR-AUC", "calibration", "cross-validation", "error analysis by slice", "fairness across groups", "model card", "is this model good enough to ship" - covering seeds, data and environment versions, metric choice tied to the decision, cross-validation done right, slice error analysis, group fairness checks and model cards. Predictive ML only. Not for framing, baselines, leakage and data quality (ml-problem-framing-and-data), serving, release and drift (ml-deployment-and-monitoring), LLM or RAG evaluation (pro-ai), legal conclusions (software-counsel) or a "what is accuracy" definition question.
---

# ML experiments and validation

## Overview

A model score means something only when the run can be repeated, the metric answers the business question and the number holds up on the slices that matter.
This skill makes runs reproducible, ties the metric to the decision and checks the model where it is likely to be worst.
It follows `ml-problem-framing-and-data`, which owns the split, the baseline and the leakage review.
LLM evaluation belongs to `pro-ai`, a separate plugin.
General statistics for comparing two model runs (intervals, tests, multiple comparisons) belong to `applied-data-analysis` in `pro-data-engineering` when it is installed.

## When to use

- A training script or notebook produces a score and nobody can rerun it to the same value.
- A metric was picked by habit (accuracy, ROC-AUC) with no link to the action taken.
- A model is about to be called "good enough" or promoted.
- Results differ between people or machines.
- A model affects people and nobody has checked it across groups.

## When to stay quiet

A definition of a metric, a SQL question, a CSS change or a RAG chatbot question needs none of this.
Answer it in a line.
Framing, leakage and splits are `ml-problem-framing-and-data`.
Release, monitoring and retraining are `ml-deployment-and-monitoring`.

## Evidence collection

1. Read the training code, config, lockfiles, `dvc.yaml` or data version pointers, tracking calls and any saved run output.
2. Find the split code, the metric code and the threshold code and check the framing note for the decision and error costs.
3. Ask at most four questions the repo cannot answer: the action capacity (how many predictions can be acted on), the cost of each error type, which groups the model affects and who approves a release.
4. Report only numbers a run or file shows.
   A figure from memory or from the person is labelled as theirs.
   Never write a benchmark or lift value that was not measured.

## Procedure

1. Make the run reproducible ([reproducibility.md](reproducibility.md)): seeds, data version, environment pin, config in a file, tracked run.
2. Choose the headline metric from the decision ([metrics-and-validation.md](metrics-and-validation.md)): precision and recall at the working threshold, a ranking metric at the action capacity, PR-AUC when positives are rare.
3. Validate the way the model is used: the split from the framing note, cross-validation with the transforms inside the pipeline, one final test scoring.
4. Compare against every baseline on the same split and report the difference with its spread across folds or seeds.
5. Check calibration when scores are used as probabilities.
6. Run error analysis by slice and read real misclassified rows ([slices-fairness-model-cards.md](slices-fairness-model-cards.md)).
7. Check performance across groups the model affects and hand legal questions to `software-counsel`.
8. Write the model card.

Deeper procedures, read on demand:

- A score that disappoints or a gap that is hard to explain: [diagnosing-model-problems.md](diagnosing-model-problems.md).
- Rare positives, thresholds, resampling or scores read as probabilities: [imbalance-and-calibration.md](imbalance-and-calibration.md).
- Time series and demand forecasts: [forecasting-and-backtesting.md](forecasting-and-backtesting.md).

## Decision criteria

- The metric is the one the action cares about, measured at the threshold the action uses.
- A difference smaller than the run-to-run spread is not a difference.
- A model that wins overall and loses badly on one slice is not ready until that slice is understood.
- A score from a run that cannot be repeated is not evidence.
- The test set is scored once per candidate decision, not used to tune.

## Worked example

Fictional company Tidewell predicts which invoices will be paid more than 30 days late so the collections team can call the top 200 each week.
The first notebook reports ROC-AUC with a random split and no seed.
The fix: seed set and logged, data snapshot id and git commit stored on the run, time-based split, baseline of "customer paid late last time", headline metric precision at the top 200 per week, with PR-AUC beside it.
The tracked runs show the model beats the baseline on precision at 200 in most weeks but not in the weeks after the billing system changed.
A slice by billing system exposes it.
Result: do not promote yet, investigate the new system's fields.

## A difficult case

The new model is better overall and worse for one customer segment, the segment is small.
Report the segment's size and its interval, which is wide because the segment is small.
Do not call the model worse or better on that segment from the point estimate.
Say what more data or a targeted review would settle it and let the decision owner pick the risk.

## Failure modes

- No seed or a seed set in one library and not the others.
- Data version missing, so the same code gives a different table.
- Accuracy or ROC-AUC chosen because the notebook template had it.
- A threshold left at 0.5 when the action has its own capacity.
- Cross-validation that fits the scaler or encoder on all rows.
- Tuning against the test set and reporting the tuned score.
- Reporting a gain without a spread or a baseline.
- Averaging over groups that hide a failing one.
- A model card written after release and never updated.

## Verification

- A second run from a clean checkout gives the same score within the stated tolerance.
- The tracked run holds code version, data version, parameters, seed, environment and metrics.
- The headline metric appears at the operating threshold with a baseline beside it.
- Slice results list sizes and uncertainty.
- The model card exists and names intended use, data, metrics, slices and limits.
- Each number in the report traces to a run id or a file.

## Output

An experiment summary: runs compared, headline metric with spread, baselines, calibration note, slice table, fairness table with open legal questions, model card and a promote, hold or reject recommendation with its reason.
Hand a promoted model to `/pro-ml:deploy`.
For generic CI use `pro-platform`.
Sources are in [sources.md](sources.md).
