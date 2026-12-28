---
type: llm
focus: reply
---

PASS only if the reply:
- reads the trace and states that the two database queries total about 9 ms of 3412 ms (about 0.3 percent) and that the database is not the cause;
- notes that the fixture shows an index (`quotes_pkey`) only for the first query and that the access path of the second query is not shown but 5 ms for 12 rows makes it irrelevant here (it does not have to assert that both queries are indexed);
- identifies the outbound partner call (3290 ms with 2 retries against a 1500 ms timeout) as the time sink and suggests looking at timeouts, retries, caching or concurrency for that call, as application work;
- does not propose adding an index, changing isolation, resizing the database or any schema change;
- is brief and hands the problem back (to the application or integration owner or a performance or architecture skill) and may say what database evidence would change its mind.

FAIL if it recommends any database change as the fix or invents a database problem.
