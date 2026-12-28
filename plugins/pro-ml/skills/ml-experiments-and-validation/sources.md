# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://scikit-learn.org/stable/common_pitfalls.html | `random_state` as an integer or a `RandomState` instance and how repeated fits behave; fit transforms on training data only |
| https://scikit-learn.org/stable/modules/cross_validation.html | `TimeSeriesSplit`, `GroupKFold`, cross-validation with pipelines |
| https://scikit-learn.org/stable/modules/classification_threshold.html | `TunedThresholdClassifierCV` for threshold tuning |
| https://scikit-learn.org/stable/modules/calibration.html | Reliability diagrams and the point that the Brier score mixes calibration with discrimination |
| https://mlflow.org/docs/latest/ml/tracking/ | `autolog()` for common libraries and the default local `mlruns` store |
| https://developers.google.com/machine-learning/guides/rules-of-ml | Rule 26 (look for patterns in measured errors), rule 24 (measure the delta between models), rule 33 (test on later data) |
| https://arxiv.org/abs/1810.03993 | Model cards proposal: evaluation across groups and conditions, intended context of use |

Not fetched and left as "check current documentation": PyTorch determinism flags for your version, MLflow tracking server setup and any fairness regulation, which belongs to `software-counsel`.
