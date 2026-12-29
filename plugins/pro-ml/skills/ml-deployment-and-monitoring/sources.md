# Sources

Fetched with `curl -sL`, checked 2026-12-28.
The text of this skill is written in its own words.

| Page | Used for |
| --- | --- |
| https://mlflow.org/docs/latest/ml/model-registry/ | Registered model versions, aliases such as `@champion`, tags and lineage for controlled promotion |
| https://mlflow.org/docs/latest/ml/tracking/ | Tracking runs and default local `mlruns` store |
| https://developers.google.com/machine-learning/guides/rules-of-ml | Rules 8 to 10 (freshness, sanity checks before export, silent failures), rule 29 (log serving features), rule 32 (reuse code), rule 37 (measure training-serving skew) |
| https://scikit-learn.org/stable/common_pitfalls.html | Inconsistent preprocessing between training and prediction |
| https://developers.google.com/machine-learning/guides/rules-of-ml | Training-serving skew is named throughout the guide; the rules on logging serving features and reusing code underlie the replay test |
| https://exp-platform.com/Documents/2019_KDDFabijanGupchupFuptaOmhoverVermeerDmitriev.pdf | Fabijan and others, Diagnosing Sample Ratio Mismatch in Online Controlled Experiments (KDD 2019) (checked 2026-12-28: the URL serves the PDF; the older 2019-KDD-SRM.pdf path returned HTTP 404 and the ACM page returned 403 to curl). The chi-square check and the causes listed come from general experimentation practice, so confirm against the paper before quoting a threshold |

Not fetched and left as "check current documentation": drift statistics offered by any monitoring library, stage-based promotion in your MLflow version, feature store products, cloud serving products and every price or service-level figure.
