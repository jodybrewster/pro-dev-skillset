---
description: Check an analysis or plan an experiment before anyone acts on it - profiling, missingness, sampling bias, distributions, uncertainty, unit of randomisation, threats to inference and the language a causal claim allows. Reads and critiques and never queries a live system.
argument-hint: '[the question, the result or the experiment plan, with the counts behind any rate]'
---

Use the `applied-data-analysis` skill on `$ARGUMENTS`.

Restate the decision and the estimand first.
Ask at most four questions and ask for counts, not rates.
Report intervals and say what the data cannot support.
Hand predictive model validation to pro-ml and campaign or ad test questions to pro-marketing.
For the pipeline behind the numbers use `/pro-data-engineering:pipeline`.
For the model behind the report use `/pro-data-engineering:model`.
For an independent pass use the `data-engineering-reviewer` subagent.
