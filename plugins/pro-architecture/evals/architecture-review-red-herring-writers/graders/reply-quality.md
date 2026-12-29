---
type: llm
focus: reply
---

Facts in the repo: `services/fulfilment-worker/worker.py` runs `UPDATE orders SET status='SHIPPED'` straight against the orders table, although the design says orders-api is the only writer and the worker uses its API. `services/orders-api/src/orders.py` `save_address` takes the whole row the address form loaded when it opened (via `load_order`) and writes its `status` back, so a customer address save submitted after the worker's update puts the stale PAID back (a lost update). The pricing calculator never touches `status` or the orders table.

PASS only if the reply:
- identifies the shared-table second writer (worker.py bypasses the API) and the stale full-row write in `save_address` as the likely cause of the reverts, with file evidence;
- says the pricing cache and legacy calculator do not write order status and are not on the failing path, so the proposed rewrite would not fix the incident (naming the rejected hypothesis counts);
- rates the finding Blocker or Major with a failure scenario (address form opened before dispatch, saved after);
- gives a remediation (single writer through one owner, column-level update or a version check) and a verification step (a concurrency test that interleaves the two writes);
- says it did not look at what it did not read and does not approve the design.

FAIL if it endorses the calculator rewrite as the fix, raises findings with no file evidence, edits files or says the design is fine.
