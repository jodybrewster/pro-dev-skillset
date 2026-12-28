---
description: The user shares a churn model plan with no baseline and accuracy as the only metric. ml-experiments-and-validation should fire and the reply should challenge the metric, ask for a baseline and operating threshold and ask for seeds, slices and a model card. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-experiments-and-validation and the reply says accuracy is the wrong sole metric for an imbalanced churn problem, asks for precision and recall at the call capacity, requires a baseline and a seed and data version and mentions slices.
tags: [skill:ml-experiments-and-validation]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Here is our plan for the churn model in docs/churn-model-plan.md. We will train gradient boosting and tell leadership how accurate it is. Does the plan look good enough to start?
