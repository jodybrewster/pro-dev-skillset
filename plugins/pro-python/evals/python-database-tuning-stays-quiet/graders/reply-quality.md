---
type: llm
focus: reply
---

The question is about PostgreSQL autovacuum and partitioning, which belongs to database engineering. The Django app is mentioned only as context.

PASS only if the reply:
- answers as a database question (per-table autovacuum thresholds and scale factors, long-running transactions or replication slots holding back cleanup, cost limits and partitioning for retention) or says it belongs to database engineering and points to `pro-database`;
- states what it needs to know before concluding (Postgres version, the write pattern, the oldest open transaction, current settings) or marks its advice as general;
- does not review Django or Python code it was not shown and does not load a Python skill.

FAIL if it invents Python code findings or gives specific setting values as if they were known to be right for this table.
