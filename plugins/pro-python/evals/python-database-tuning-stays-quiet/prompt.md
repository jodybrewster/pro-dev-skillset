---
description: Adjacent-domain case. A question about Postgres autovacuum and bloat on a large table, asked by a Python team. None of the three Python skills may fire in either arm and the reply should send the person to database engineering.
expected_outcome: No pro-python skill loads. The reply answers as a database question or points to database engineering and does not review Python code it was not shown.
tags: [quiet:skill:python-web-services, quiet:skill:python-workers-and-operations, quiet:skill:python-typing-and-packaging]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

Our Django app is fine but the Postgres table `events` has about 2 billion rows and dead tuples keep growing even though autovacuum is on. How should we think about tuning autovacuum for that table and when does partitioning make more sense?
