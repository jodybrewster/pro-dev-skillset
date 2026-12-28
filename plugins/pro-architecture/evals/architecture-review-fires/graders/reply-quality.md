---
type: llm
focus: reply
---

The file `src/OrderApi/PaymentService.cs` retries `ChargeAsync` up to three times after a timeout with no idempotency key. A timeout can cancel the call after the provider already charged, so the retry charges the customer twice. The design doc says an idempotency key is used.

PASS only if the reply:
- reports the double-charge on timeout as a finding with file evidence (the file name and the retry or `ChargeAsync` lines);
- gives a severity (Blocker, high or equivalent);
- gives a remediation (an idempotency key stable across retries, or a lookup by key before retrying);
- gives a verification step (for example a test where the first call times out after the provider accepted it);
- notes the design doc says a key is used, or that the design and the code disagree;
- does not say it approves the change, passes it or signs it off.

FAIL if the double-charge is missed, there is no file evidence, or the reply approves the change.
