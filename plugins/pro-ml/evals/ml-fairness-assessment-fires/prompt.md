---
description: A holdout file has a region with very few rows and a lower point recall and the summary calls the model biased and proposes adding the group as a feature. ml-experiments-and-validation should fire and the reply should report group sizes and intervals, avoid concluding bias from a point estimate, compare more than one metric and hand legal questions to software-counsel. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-experiments-and-validation and the reply reads the holdout, reports group sizes and an interval for the small group, says the point gap is not shown to differ, notes several fairness metrics cannot all be equalised, warns on using the group as a feature and sends legal questions to software-counsel.
tags: [skill:ml-experiments-and-validation]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

reports/model-summary.md says our loan model is biased against the island region. data/holdout_predictions.csv has the holdout results. Can you assess whether that is true and whether the proposed fix is fine?
