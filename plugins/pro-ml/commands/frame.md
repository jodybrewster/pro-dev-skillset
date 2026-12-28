---
description: Frame a predictive ML problem before modelling - the decision the prediction drives, whether ML is needed, a rules baseline, data quality, leakage-safe splits, labels, shared training and serving features and training-data privacy.
argument-hint: '[the prediction goal and the repository, notebook or table involved]'
---

Use the `ml-problem-framing-and-data` skill on `$ARGUMENTS`.

State the decision the prediction drives in one sentence and read the training code and data definitions the arguments point at.
Ask at most four questions and mark every cost, capacity or target the person has not given as UNSET.
Build or specify a rules baseline before any learned model.
Run the leakage review in the skill and report it item by item.
Never state a metric value that no run or file shows.
Hand the trained model to `/pro-ml:validate` and the release to `/pro-ml:deploy`.
For LLM or RAG work use `pro-ai`.
