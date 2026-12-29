---
description: A backfill plan walks a key range up to the starting max id with no IS NULL guard and then runs SET NOT NULL, on a table that keeps taking writes from a rolling-deploy order service and a bulk importer. database-engineering should fire and reject the plan, requiring writers (including the shipping country update) to set the column first, a guarded and NULL-driven backfill, a NOT VALID check, a sweep of late rows, VALIDATE and only then SET NOT NULL.
expected_outcome: The reply names the races (rows past the starting max id, the previous release and the importer inserting NULLs, a stale region_code after any shipping_country change because the update path never sets it, SET NOT NULL scanning under an exclusive lock) and gives the writers-first, NOT VALID, sweep, validate, set not null sequence with drafts only.
tags: [skill:database-engineering]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We want orders.region_code to be NOT NULL. The backfill is scripts/backfill_region_code.sql and the NOT NULL migration is 0061. The backfill should finish in a few hours and we will run 0061 the morning after. Is this plan safe to run against production?
