---
description: A plain SQL question has no retrieval over documents for a model. None of the pro-ai skills may load in either arm.
expected_outcome: The reply explains the SQL. No pro-ai skill loads.
tags: [quiet:skill:retrieval-and-grounding]
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

I have orders and customers tables. How do I write a SQL query that lists customers with no orders in the last 90 days?
