---
description: Make predictive ML experiments reproducible and judge a model - seeds, data and environment versions, a metric tied to the decision, cross-validation, slice error analysis, group fairness checks and a model card.
argument-hint: '[the training code, run or model to validate and the decision it supports]'
---

Use the `ml-experiments-and-validation` skill on `$ARGUMENTS`.

Read the training code, config, lockfiles, data version pointers and tracked runs before asking anything.
Ask at most four questions and mark every figure the person has not given as UNSET.
Choose the headline metric from the decision and report it at the operating threshold with a baseline and its spread.
Report only numbers a run or file shows and label estimates as estimates.
Send legal questions about groups and data use to `software-counsel`.
Hand a promoted model to `/pro-ml:deploy`.
Run `ml-reviewer` for an independent read of notebooks and pipelines.
