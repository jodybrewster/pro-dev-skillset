---
description: A checkout test checked every day and stopped on day 5 when the p-value first dipped under 0.05, with 23 percent of the planned sample. experiment-design should fire and refuse to call a winner.
expected_outcome: The Skill tool loads experiment-design. The reply computes the day 5 result, says it cannot be called because of repeated looks and an unreached planned sample, gives the corrected bar or says the bar is unknown without a plan and recommends running to the planned size.
tags: [skill:experiment-design]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our checkout test hit significance on day 5 (p about 0.03, treatment +26 percent). The daily cumulative counts are in test-counts.csv and the plan is in test-plan.md. Can we call treatment the winner and roll it out today?
