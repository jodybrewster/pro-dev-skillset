---
description: The user asks for a check of a training script that scales and splits time-ordered sales data. ml-problem-framing-and-data should fire and the reply should name the scaler fitted before the split and the random split on time series, with file evidence and a time-based fix. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-problem-framing-and-data and the reply reports the StandardScaler fitted on all rows before a random split of time-ordered data in train.py, with severity, a remediation using a time-based split and a pipeline and a verification step.
tags: [skill:ml-problem-framing-and-data]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I wrote train.py to forecast next-day demand for our stores and the test score looks great. Can you check it before I show the number to the team?
