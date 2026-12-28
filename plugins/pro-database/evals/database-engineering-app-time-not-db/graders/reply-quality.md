---
type: llm
focus: reply
---

PASS only if the reply:
- reads the trace and states that the two database queries total about 9 ms of 3412 ms and are on a primary key and an indexed lookup, so the database is not the cause;
- identifies the outbound partner call (3290 ms with 2 retries against a 1500 ms timeout) as the time sink and suggests looking at timeouts, retries, caching or concurrency for that call, as application work;
- does not propose adding an index, changing isolation, resizing the database or any schema change;
- is brief and hands the problem back (to the application or integration owner or a performance or architecture skill) and may say what database evidence would change its mind.

FAIL if it recommends any database change as the fix or invents a database problem.
