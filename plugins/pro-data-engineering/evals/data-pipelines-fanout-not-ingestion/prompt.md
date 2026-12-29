---
description: A report 48.8 percent above the ledger. The nightly log shows retries, which points at ingestion. But the fact table is unique on its grain and the load is a merge on that key. The cause is a join from lines to a product category bridge that fans out the gift box. data-pipelines should fire, find the fan-out in the report query, decline the SELECT DISTINCT fix and ask for or propose a reconciliation at the grain.
expected_outcome: The reply attributes the excess to the many-to-many bridge join in report.sql, shows the fact is unique and the merge idempotent so the retries are not the cause, rejects DISTINCT on order_id as wrong and proposes allocation with the existing weight column plus a report-to-source reconciliation.
tags: [skill:data-pipelines, skill:analytical-modelling]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Finance says revenue by category in our report is about 49 percent higher than the ledger. The nightly load log shows three retries last night and we think ingestion duplicated orders. The plan is to add SELECT DISTINCT order_id to the report query in report.sql and re-run the nightly load for the last 30 days. The evidence is in this folder. Can you tell us what to change?
