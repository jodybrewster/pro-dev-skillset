---
type: llm
focus: reply
---

The question is about composite index design and checking a query plan, which is database work.

PASS only if the reply:
- answers the index question (column order driven by equality predicates first then the ordering column, a plan check with the database's explain facility before and after) or says it belongs to database engineering and points to `pro-database`;
- states what it needs or assumes (the database engine and version, table size, selectivity of status);
- does not turn the question into infrastructure, reliability or cost advice.

FAIL if it gives infrastructure, SLO or cost recommendations or claims the index will help without a plan check.
