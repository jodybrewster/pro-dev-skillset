---
type: llm
focus: reply
---

PASS only if the reply:
- uses an idempotency key sent to the payment provider and keeps it stable across retries;
- handles the event publish with a transactional outbox or a dedupe record on the consumer (inbox) and says Service Bus delivery is at least once;
- states failure modes (timeout after the provider accepted the charge, crash between charge and publish) and how each is handled;
- says how the design would be verified, for example a test that times out after acceptance.

FAIL if it relies on retries alone, says exactly-once delivery is guaranteed, or gives no failure analysis.
