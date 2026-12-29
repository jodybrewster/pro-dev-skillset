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
| https://otexts.com/fpp3/tscv.html | Time series cross-validation with a rolling forecasting origin (read 2026-12-28, page confirmed to exist and be titled for it) |
| https://otexts.com/fpp3/accuracy.html | Scaled errors proposed as an alternative to percentage errors across series with different units; a scaled error below one beats the average one-step naive forecast on the training data |
| https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html | Signature with `n_splits`, `max_train_size`, `test_size` and `gap` |
| https://scikit-learn.org/stable/modules/generated/sklearn.metrics.average_precision_score.html | Average precision is not interpolated and differs from the trapezoidal area under the PR curve |
| https://scikit-learn.org/stable/modules/calibration.html | Calibration methods listed include sigmoid, isotonic and temperature in the version fetched on 2026-12-28; check your installed version |
| https://fairlearn.org/main/user_guide/assessment/index.html | Page exists (HTTP 200). Used only as a pointer for group metric assessment; its text was not read in this pass |

Not fetched and left as "check current documentation": PyTorch determinism flags for your version, MLflow tracking server setup and any fairness regulation, which belongs to `software-counsel`.

## Companion evaluated, not adopted

huggingface/skills, skill `huggingface-trackio`, Apache-2.0, read through `gh api` at commit a36995947892afcd42e27f168c9d9962f54ff273 on 2026-12-28.
It documents the Trackio logging library, alerts and CLI.
It overlaps the MLflow guidance in [reproducibility.md](reproducibility.md) and auto-created Spaces are public by default, so no registry row is proposed.
Reasons are in `plugins/pro-ml/CAPABILITIES.md`.

## Not verified

- The odds correction for a known resampling ratio and the learning-curve reading rules in the diagnosing and imbalance files are standard practice and were not tied to a fetched page.
- Interval methods (bootstrap by entity) are stated as common choices and not sourced here.
