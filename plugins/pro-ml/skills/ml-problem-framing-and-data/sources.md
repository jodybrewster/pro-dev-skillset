# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://scikit-learn.org/stable/common_pitfalls.html | Data leakage is information unavailable at prediction time used while building the model; never call `fit` on test data; leakage applies to scalers, imputers and PCA as well as feature selection; use the same transforms at training and prediction time; `random_state` handling |
| https://scikit-learn.org/stable/modules/cross_validation.html | `TimeSeriesSplit` (training sets are supersets of earlier ones) and `GroupKFold` (a group never sits in both train and test) |
| https://scikit-learn.org/stable/modules/classification_threshold.html | `TunedThresholdClassifierCV` tunes the decision threshold with internal cross-validation |
| https://developers.google.com/machine-learning/guides/rules-of-ml | Rule 1 (launch without ML), rule 3 (ML over a complex heuristic), rule 4 and 5 (simple first model and pipeline tested apart from learning), rule 9 and 10 (sanity checks before export, silent failures), rule 11 (feature owners), rule 29 and 32 and 37 (log serving features, reuse code, measure skew), rule 31 (joined tables change), rule 33 (test on data after the training period) |

Not fetched and left as "check current documentation": exact `TimeSeriesSplit` and `GroupKFold` signatures for your scikit-learn version and any legal rule on training data, which belongs to `software-counsel`.
