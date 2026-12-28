---
name: ml-problem-framing-and-data
description: Use to frame and de-risk a predictive ML problem before modelling - "should we use ML for this", "churn model", "fraud model", "demand forecast", "baseline model", "data leakage", "train test split", "time-based split", "class imbalance", "label quality", "training-serving skew", "feature pipeline", "scaler fit before the split", "random split of time series" - covering the decision the prediction drives, a rules or heuristic baseline, data quality, leakage, splits, labels and features shared with serving. Predictive and tabular ML only. Not for metrics and validation of a trained model (ml-experiments-and-validation), serving and drift (ml-deployment-and-monitoring), LLM, RAG or prompt design (pro-ai), generic SQL or ETL or a one-line "what is machine learning" question.
---

# ML problem framing and data

## Overview

Most failed predictive models fail before the first fit.
The target was vague, no baseline existed, the split leaked the future into the past or the features at training time were not the features at serving time.
This skill fixes those four things first.
It is for predictive ML on tabular, event or time series data.
Generative application design (LLM prompts, retrieval, agents) belongs to `pro-ai`, a separate plugin.

## When to use

- Someone proposes a model and has not said which decision it changes.
- A notebook or script splits, scales, selects features or imputes and the order of those steps is unclear.
- A metric looks too good or offline results are far better than production results.
- Labels come from a process nobody has audited (human annotation, a proxy event, a delayed outcome).
- Training data includes personal data and nobody has said why it may be used.

## When to stay quiet

A definition of machine learning, a SQL question, a CSS change or a prompt-engineering question needs none of this.
Answer it directly in a line.
Model scoring, slices and fairness are `ml-experiments-and-validation`.
Release, monitoring and retraining are `ml-deployment-and-monitoring`.

## Evidence collection

1. Read the repo first: training scripts, notebooks, `features/`, SQL that builds the training table, any `dvc.yaml`, the config that names the target and the split.
2. Find the target definition in code and the moment each feature would be known in production.
3. Ask at most four questions, only for what files cannot answer: which decision the prediction drives and who acts on it, what each error type costs (estimate, labelled as an estimate), how soon the true label arrives and whether the data may be used for this purpose.
4. Never state a metric value, a lift or a cost you did not read from a file or a run.
   Mark every figure given by the person as theirs and every guess as an estimate.

## Procedure

1. Frame it: write the decision, the action taken per prediction, the cost of a false positive and a false negative and the label delay ([framing-and-baselines.md](framing-and-baselines.md)).
2. Ask whether ML is needed at all.
   Build a rules or heuristic baseline first and keep it as the bar the model must beat.
3. Check the data: counts, missingness, duplicates, ranges, key uniqueness, drift between months ([data-quality-and-features.md](data-quality-and-features.md)).
4. Choose the split from how the model will be used: time-based for anything that predicts the future, group-based for repeated entities, stratified only when neither applies ([leakage-and-splits.md](leakage-and-splits.md)).
5. Fit every preprocessing step on the training fold only, inside a pipeline object.
6. Audit labels and class balance before tuning anything.
7. Define features once and run the same code in training and serving.
8. Record the legal basis and consent for the training data and send open questions to `software-counsel`.

## Decision criteria

- No named decision means no model yet.
- A rules baseline that gets close enough to the need wins on cost, explainability and maintenance.
- A split that does not mirror deployment is wrong however clean it looks.
- A feature unknowable at prediction time is leakage, even when it is highly predictive.
- Imbalance is handled by metric and threshold choice first, resampling second.

## Worked example

Fictional company Marrowbank sells subscriptions and wants a churn model.
The notebook one-hot encodes plans, fits a `StandardScaler` on the full table, then does a random 80/20 split and reports a very high accuracy.
The decision is who gets a retention call next month and the call team can handle a few hundred calls.
Findings: the churn rate is low enough that always predicting "stays" would already score high on accuracy (check the actual rate in the table before saying how high).
The `days_since_last_login` feature is computed at extract time, after churn, so it leaks.
A baseline of "no login in 30 days" has not been tried.
Plan: define the label as cancellation within 30 days of a snapshot date, build snapshots monthly, split by snapshot date, fit the scaler inside a pipeline on the earlier snapshots, compare against the login-gap rule at the call team's capacity.

## A difficult case

Customers appear in many monthly snapshots and the label is delayed 60 days.
A time split alone still leaks if the last training snapshots have labels resolved after the test period starts.
Cut training at the test start minus the label delay and say so in the plan.
A group split by customer is wrong here if the product is used on returning customers, because it removes the repetition the model will see in production.

## Failure modes

- Random split on data with time order or repeated entities.
- Scaler, imputer, encoder or feature selection fitted before the split.
- Target encoding or aggregates computed over the whole table.
- Accuracy on imbalanced classes with no baseline.
- Labels that record the action taken, not the outcome.
- Features defined in a notebook and re-implemented in the service.
- Resampling before the split, which copies test rows into training.
- Training on personal data with no stated purpose.

## Verification

- The plan names the decision, the action and the cost of each error type, with estimates labelled.
- A baseline exists, is measured on the same split and is recorded.
- The split mirrors deployment and the leakage review in [leakage-and-splits.md](leakage-and-splits.md) is answered item by item.
- No transformer is fitted outside a training-fold pipeline.
- Training and serving import the same feature code or a parity test compares them.
- The data purpose and consent question is answered or handed to `software-counsel`.

## Output

A framing note in the repo's usual doc place: decision, error costs, label definition and delay, baseline, split, leakage review, data-quality summary, feature ownership and privacy status.
List open questions apart from findings.
Hand the trained model to `/pro-ml:validate`, for generic pipeline CI use `pro-platform`.
Sources for the external guidance used here are in [sources.md](sources.md).
