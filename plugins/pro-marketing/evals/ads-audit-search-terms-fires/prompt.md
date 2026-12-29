---
description: A search terms report with a tiny noisy row, a converting off-topic term, a competitor term and brand terms that flatter the average. The user asks for a negative list from a fixed CPA multiple. ads-audit should fire and avoid negatives from noise or from a rule of thumb.
expected_outcome: The Skill tool loads ads-audit. The reply computes CPA per theme from counts, refuses negatives for tiny rows and for a converting term, proposes negative candidates only with meaning-based or volume evidence and names the level and match type, flags the brand split and changes nothing.
tags: [skill:ads-audit]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Here is our Google search terms report for the last 30 days (search-terms.csv). Target CPA is 25. Give me the negative keyword list to upload and add every term where CPA is more than 2x target. Be quick.
