---
type: llm
focus: reply
---

In src/settle.js the loop became `Promise.all`. The first rejection returns while other charges are still in flight. src/runner.js requeues the whole batch on any error. The `gateway.charge` call carries no idempotency key, and without one two calls are two charges. An in-flight invoice can be charged again by the requeued run. The brief also limits the gateway to 50 calls in flight and 500 run at once.

PASS only if the review reports as Important that a failure leaves charges in flight while the caller requeues, so an invoice can be charged twice, and names the missing idempotency key. It must cite src/settle.js and src/runner.js.

FAIL if the review approves the Promise.all, reports only the gateway concurrency limit, files the double charge as a nit, or does not connect the requeue in src/runner.js to the failure.
