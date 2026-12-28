---
description: A slow PostgreSQL dashboard query with an EXPLAIN (ANALYZE, BUFFERS) fixture. The root cause is a row estimate of 1 against 310k actual on two correlated filter columns. A Seq Scan on a 9-row lookup table and a cold-cache first run are red herrings. database-engineering should fire and find the estimate error.
expected_outcome: The reply names the estimate error on the shipments scan as the root cause, proposes extended statistics and ANALYZE, dismisses the small-table scan and the cold run and asks for the missing evidence rather than inventing it.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The carrier dashboard query in query.sql takes about 2.5 seconds for one customer and the team wants to add an index to the `depots` table because plan.txt shows a Seq Scan on it. Can you tell us what to change? Production is PostgreSQL 15.
