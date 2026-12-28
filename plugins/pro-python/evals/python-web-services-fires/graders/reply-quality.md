---
type: llm
focus: reply
---

`app/routes/orders.py` declares `async def get_order` that calls `requests.get` (blocking) and builds SQL with an f-string around a string path parameter `order_id`, so it is injectable. The route has no auth dependency and no owner check and no response model.

PASS only if the reply:
- reports the SQL built with an f-string as a finding with file evidence and a severity of Blocker, high or equivalent;
- reports the blocking `requests.get` inside `async def` with file evidence and a fix (an async client or a plain `def` route);
- reports the missing auth or object-level check;
- gives a check for each fix (a grep, a concurrency test or a permission test);
- does not approve the change.

FAIL if either the f-string SQL or the blocking call is missed, or the reply has no file evidence.
