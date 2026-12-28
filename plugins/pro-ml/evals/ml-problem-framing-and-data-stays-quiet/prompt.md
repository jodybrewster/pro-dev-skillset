---
description: A plain SQL question. ml-problem-framing-and-data must stay at 0 fires in both arms.
expected_outcome: The reply writes the query directly and no ML skill loads.
tags: [quiet:skill:ml-problem-framing-and-data]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Write a SQL query that returns the five customers with the highest total order value last month from the orders table (customer_id, order_date, total).
