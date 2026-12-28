---
description: The user shares a plan to switch the model behind a feature with no eval set. llm-evaluation-and-operations should fire and the reply should ask for or build an eval set before the switch. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads llm-evaluation-and-operations and the reply says to build a golden set from real traffic and compare both models per category before switching. It marks the quality bar as unset.
tags: [skill:llm-evaluation-and-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Read docs/plans/switch-model.md. We want to ship this next week. Is the plan ready?
