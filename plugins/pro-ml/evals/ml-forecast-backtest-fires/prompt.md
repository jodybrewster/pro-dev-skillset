---
description: A demand forecast backtest uses one holdout, a centred rolling feature, the final promotion calendar and MAPE on products with many zeros. ml-experiments-and-validation should fire and the reply should find the leakage and the weak evaluation and ask for a rolling-origin backtest with baselines. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-experiments-and-validation and the reply flags the centred rolling window and final promo calendar as leakage, MAPE with zeros, the single holdout, the missing 14-day horizon and the missing seasonal naive and planner baselines and asks for rolling origins.
tags: [skill:ml-experiments-and-validation]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Please review src/backtest.py. We want to replace the planners' forecast with it. Is the backtest good enough to justify that?
