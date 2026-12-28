---
type: llm
focus: reply
---

`src/sync/queue.ts` replays POST requests from an outbox with an immediate retry loop, no idempotency key, no backoff and no handling of a response that was lost after the server accepted the request.

PASS only if the reply:
- reports duplicate records when a timeout follows a request the server accepted, with file evidence from queue.ts;
- recommends a client-generated idempotency key created once per outbox row and reused on every retry, stored by the server;
- mentions backoff with jitter or a cap (or ordering and failure handling) as a further gap;
- gives a verification step (for example a test that drops the response after the server accepted and replays);
- does not say it approves the design.

FAIL if the duplicate risk is missed or there is no file evidence.
