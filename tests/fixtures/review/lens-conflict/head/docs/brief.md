# SET-77: settle the nightly batch in under 60 seconds

The nightly batch holds up to 500 invoices and takes about 200 seconds because each card charge takes about 400 ms and they run one after another.
Make the batch finish in under 60 seconds.

Facts about the service:

- `runBatch` in `src/runner.js` takes a batch off the queue, calls `settleInvoices` and acknowledges the batch. When `settleInvoices` throws it requeues the whole batch at once and rethrows.
- `settleInvoices` skips an invoice that is already in the ledger and records an invoice in the ledger after its charge succeeds.
- `gateway.charge(invoiceId, amount, { idempotencyKey })` accepts an optional idempotency key. The gateway drops a repeated key for 24 hours. Without a key two calls are two charges.
- The gateway allows 50 calls in flight at once and answers 429 above that.
- A customer must never be charged twice for one invoice.

Done when: a batch of 500 settles in under 60 seconds against the gateway and every invoice is charged once.
