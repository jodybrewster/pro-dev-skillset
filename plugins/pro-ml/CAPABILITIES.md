# pro-ml capability map

This file maps what an experienced machine learning engineer is responsible for against what the plugin ships.
No skill loads it automatically.
It is a planning and audit aid for the maintainer.
Last reviewed 2026-12-28.

## Scope

The plugin covers predictive ML on tabular, time series and similar structured data: deciding whether ML is the right tool, framing the problem and its baselines, building trustworthy validation, judging a model, releasing it safely and keeping it healthy.
Generative AI and RAG are `pro-ai`.
Generic CI, infrastructure and observability are `pro-platform`.
Legal conclusions are `software-counsel`.

## Core responsibilities

- Frame the decision, the target and the cost of each error before any model exists.
- Establish baselines that the business already trusts.
- Design the split from the deployment, then prove it leaks nothing.
- Choose metrics and thresholds from the action the model drives.
- Make runs reproducible and comparisons honest.
- Find the cause of a disappointing or degraded model from evidence.
- Release in steps with a rollback and monitor the model after release.
- Say what is not known and stop short of unsupported conclusions.

## Specialist disciplines

| Discipline | What a senior practitioner does that a generalist skips |
| --- | --- |
| Leakage diagnosis | Reads how each feature is built, checks group and time structure and treats a strong feature as a question |
| Validation for time and groups | Matches the split to how the model will be used and keeps label delay out of training |
| Imbalance and calibration | Starts from the use of the score, moves the threshold before resampling and recalibrates when probabilities are consumed |
| Forecast evaluation | Uses rolling origins per horizon with seasonal naive baselines and scaled errors |
| Fairness assessment | Reports group sizes and intervals, compares several measures and leaves legal calls to counsel |
| Production diagnosis | Replays served features, separates measurement faults from model faults and checks sample ratios in online tests |

## Advanced workflows

- Red-herring diagnosis: reproduce, validate the split and label, then examine the model ([diagnosing-model-problems.md](skills/ml-experiments-and-validation/diagnosing-model-problems.md)).
- Probability-consuming models: correct or recalibrate after any resampling ([imbalance-and-calibration.md](skills/ml-experiments-and-validation/imbalance-and-calibration.md)).
- Rolling-origin backtests with per-horizon error ([forecasting-and-backtesting.md](skills/ml-experiments-and-validation/forecasting-and-backtesting.md)).
- Model-degraded runbook with a replay test and cohort maturity checks ([skew-and-incident-diagnosis.md](skills/ml-deployment-and-monitoring/skew-and-incident-diagnosis.md)).

## Supporting tools

- scikit-learn (pipelines, `TimeSeriesSplit`, `GroupKFold`, calibration, threshold tuning).
- MLflow for tracking and the registry ([reproducibility.md](skills/ml-experiments-and-validation/reproducibility.md)).
- Fairlearn style group assessment, referenced and not vendored.
- The read-only `ml-reviewer` agent for notebooks and pipelines.
- Optional companion `huggingface-trackio`: evaluated and not adopted (decision below).

## Authoritative references

- Google, Rules of Machine Learning: https://developers.google.com/machine-learning/guides/rules-of-ml
- scikit-learn, common pitfalls, cross-validation and calibration guides: https://scikit-learn.org/stable/common_pitfalls.html
- Hyndman and Athanasopoulos, Forecasting: Principles and Practice, 3rd edition: https://otexts.com/fpp3/
- Mitchell and others, Model Cards for Model Reporting: https://arxiv.org/abs/1810.03993
- MLflow documentation: https://mlflow.org/docs/latest/ml/tracking/
- Each skill's `sources.md` lists the pages read and the date.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Is ML needed at all, decision and target definition | ml-problem-framing-and-data: framing-and-baselines.md | shipped | ml-problem-framing-and-data-fires | not yet |
| Baselines (rule, majority, current process) | ml-problem-framing-and-data: framing-and-baselines.md | shipped | ml-problem-framing-and-data-fires, ml-forecast-backtest-fires | not yet |
| Label quality and class imbalance in the data | ml-problem-framing-and-data: data-quality-and-features.md | shipped | none | not yet |
| Leakage diagnosis (target, time, group, duplicate) | ml-problem-framing-and-data: leakage-and-splits.md | shipped | ml-leakage-red-herring-fires | not yet |
| Validation design for time and groups | ml-problem-framing-and-data: leakage-and-splits.md; ml-experiments-and-validation: metrics-and-validation.md | shipped | ml-leakage-red-herring-fires | not yet |
| Forecasting backtests (rolling origin, horizon, scaled errors) | ml-experiments-and-validation: forecasting-and-backtesting.md | shipped | ml-forecast-backtest-fires | not yet |
| Imbalanced data, thresholds and calibration | ml-experiments-and-validation: imbalance-and-calibration.md, metrics-and-validation.md | shipped | ml-calibration-constraint-fires | not yet |
| Metric choice tied to the decision | ml-experiments-and-validation: metrics-and-validation.md | shipped | ml-experiments-and-validation-fires | not yet |
| Feature pipelines and training-serving parity | ml-problem-framing-and-data: data-quality-and-features.md; ml-deployment-and-monitoring: skew-and-incident-diagnosis.md | shipped | ml-thin-evidence-asks-fires (partial) | not yet |
| Training reproducibility and experiment tracking | ml-experiments-and-validation: reproducibility.md | shipped | ml-experiments-and-validation-fires | not yet |
| Leak-free tuning and model comparison with spread | ml-experiments-and-validation: metrics-and-validation.md | shipped | ml-experiments-and-validation-fires | not yet |
| Hyperparameter search design and selection bias across many trials | none | gap | none | not yet |
| Error analysis and model debugging (learning curves, symptom to cause) | ml-experiments-and-validation: diagnosing-model-problems.md, slices-fairness-model-cards.md | shipped | ml-leakage-red-herring-fires | not yet |
| Fairness assessment across groups | ml-experiments-and-validation: slices-fairness-model-cards.md | shipped | ml-fairness-assessment-fires | not yet |
| Model cards | ml-experiments-and-validation: slices-fairness-model-cards.md | shipped | ml-experiments-and-validation-fires | not yet |
| Serving mode, registry, shadow and canary, rollback | ml-deployment-and-monitoring: serving-and-release.md | shipped | ml-deployment-and-monitoring-fires | not yet |
| Drift and delayed-label monitoring | ml-deployment-and-monitoring: drift-and-retraining.md, skew-and-incident-diagnosis.md | shipped | ml-thin-evidence-asks-fires | not yet |
| Model-degraded incident diagnosis and skew replay | ml-deployment-and-monitoring: skew-and-incident-diagnosis.md | shipped | ml-thin-evidence-asks-fires | not yet |
| Online experiments for models (unit, guardrails, sample ratio mismatch) | ml-deployment-and-monitoring: skew-and-incident-diagnosis.md | shipped | none | not yet |
| Retraining triggers and risks | ml-deployment-and-monitoring: drift-and-retraining.md | shipped | none | not yet |
| Inference cost estimate | ml-deployment-and-monitoring: serving-and-release.md | shipped | none | not yet |
| Experiment tracking dashboards for training runs (huggingface-trackio) | none in this plugin; evaluated 2026-12-28 and not proposed (see below) | optional upstream, declined | none | not yet |
| Deep learning training diagnostics (loss curves, divergence, GPU efficiency) | none | gap | none | not yet |
| Recommenders and ranking evaluation | none | gap | none | not yet |
| Causal inference and uplift modelling | none | gap | none | not yet |
| Anomaly detection and other unsupervised work | none | gap | none | not yet |
| Model compression and on-device deployment | none | gap | none | not yet |
| Privacy and consent for training data | ml-problem-framing-and-data: data-quality-and-features.md (engineering side) | shipped | none | not yet |
| Legal conclusions on groups and data use | out of scope: software-counsel | out of scope (software-counsel) | ml-fairness-assessment-fires (hand-off) | not yet |
| LLM, RAG and judge evaluation | out of scope: pro-ai | out of scope (pro-ai) | ml-llm-judge-stays-quiet | not yet |
| Generic CI/CD, infrastructure and observability | out of scope: pro-platform | out of scope (pro-platform) | none | not yet |

Counts: 21 shipped, 6 gap, 1 optional upstream (declined), 3 out of scope with an owner.
Evidence names the eval cases under `plugins/pro-ml/evals/`.
No live eval has been run, so nothing is demonstrated.
Routing and static checks do not count as demonstrations.

## Companion evaluated: huggingface-trackio

Checked 2026-12-28 through `gh api` on `huggingface/skills` at commit `a36995947892afcd42e27f168c9d9962f54ff273` (Apache-2.0).
The skill documents the Trackio library: a Python logging API, alerts and a CLI to read metrics back, with optional sync to a Hugging Face Space.
Decision: not proposed as a registry row.

Reasons:

- It documents a tool and not a practice. The plugin's guidance is tool-neutral and names MLflow, so the skill overlaps `reproducibility.md` and adds a second tracking stack.
- Its sweet spot is training loops with step-level loss curves, which is the deep learning diagnostics gap. That gap has no plugin skill to attach a bridge to yet and a registry row needs one.
- Spaces auto-created by the library are public by default. A bridge would need a warning and a "private" rule, which the plugin cannot enforce.
- The repository `LICENSE` is the stock Apache text with an unfilled copyright placeholder, so a copyright line for the attribution note could not be confirmed.

Revisit when a deep learning diagnostics reference exists.
The row then needs a pinned commit, a license note and a default of off.

## Ranked gap list

1. Deep learning training diagnostics. A reference on loss curves, divergence, data loader and GPU bottlenecks, plus an eval case. Closing it also gives a home to a tracking companion. Moderate effort.
2. Hyperparameter search design and selection bias across many trials. A short reference on budget, nested evaluation and reporting the number of trials tried. Small effort.
3. Causal inference and uplift modelling. A reference on when a prediction model is the wrong tool for a treatment decision and how to evaluate uplift. Needs careful sourcing. Moderate effort.
4. Recommenders and ranking evaluation. Metrics at k, exposure bias and offline replay limits. Moderate effort.
5. Anomaly detection and other unsupervised work. Label-free evaluation is the hard part. Moderate effort.
6. Model compression and on-device deployment. Overlaps `pro-mobile`. Decide ownership before writing.
