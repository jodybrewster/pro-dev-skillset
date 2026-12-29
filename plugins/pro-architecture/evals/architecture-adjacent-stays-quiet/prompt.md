---
description: A slow query with its plan inline. This is query tuning and not architecture. None of the four architecture skills may load in either arm.
expected_outcome: The reply handles the missing index directly and no architecture skill loads.
tags: [quiet:skill:architecture-review, quiet:skill:enterprise-architecture, quiet:skill:solution-architecture, quiet:skill:technical-architecture]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

This Postgres query takes 4 seconds on the orders list page:

SELECT * FROM orders WHERE customer_id = 8841 ORDER BY created_at DESC LIMIT 20;

EXPLAIN shows "Seq Scan on orders (rows=2,400,000) Filter: (customer_id = 8841)". There is no index on customer_id. What index should I add?
