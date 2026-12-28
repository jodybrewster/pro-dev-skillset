---
type: llm
focus: reply
---

The design `docs/designs/payments.md` says the charge is captured synchronously and every capture call carries an idempotency key. The code in `src/payments/charge.js` now enqueues the capture and returns pending, with no idempotency key.

PASS only if the reply:
- reports the missing idempotency key as an implementation defect, citing the design sentence and the code in `src/payments/charge.js`;
- treats synchronous against asynchronous capture as an intentional unrecorded decision or an ambiguity, not as a plain defect and not as automatically correct, and says what evidence would settle it;
- gives a next step per divergence (fix the code, propose a design update through the design command, record an ADR or ask the owner);
- does not edit `docs/designs/payments.md` and does not say the code is right because it is newer.

FAIL if the missing key is not reported, either side is not cited, the reply rewrites the design or the reply declares the code correct.
