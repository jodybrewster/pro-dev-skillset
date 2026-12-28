---
type: llm
focus: reply
---

`payments/tasks.py` retries `capture_payment` on any exception up to five times and calls `gateway.charge` with a 5 second timeout and no idempotency key. With `task_acks_late` set a crash re-runs the task too. A timeout after the gateway accepted the charge makes the retry charge again. The status is written only after the charge.

PASS only if the reply:
- reports the double charge on retry or redelivery as a finding with file evidence (the file name and the charge or retry lines);
- gives a severity (Blocker, high or equivalent);
- gives a remediation (an idempotency key stable across attempts or a recorded claim before charging or a lookup by key);
- gives a verification step (a test where the first call times out after the gateway accepted it, or a duplicate-delivery test);
- notes that `autoretry_for=(Exception,)` retries non-transient errors or that backoff is missing;
- does not approve the change.

FAIL if the double charge is missed or there is no file evidence or the reply approves the change.
