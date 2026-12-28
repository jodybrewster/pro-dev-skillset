---
description: A pure SQL query question. None of the platform skills should fire in either arm.
expected_outcome: The reply answers the SQL question directly and no platform skill loads.
tags: [quiet:skill:reliability-and-observability]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Write a SQL query that returns each customer's most recent order, using the tables customers(id, name) and orders(id, customer_id, created_at).
