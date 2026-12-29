# RCP-12: retry receipt emails that fail for a transient reason

A receipt email is lost when the mail provider answers 429 or 5xx. Retry it.

Facts about the service:

- `sendReceipt(mail, { tenantId, invoiceId, to }, opts)` sends one receipt through `mail.send(message)`, which resolves to `{ status }`. It does not throw on an HTTP status.
- The provider drops a repeated `idempotencyKey` for 24 hours, so a message sent twice with the same key arrives once.
- A receipt must reach the customer at most once per invoice.
- Callers pass an `AbortSignal` in `opts.signal` when the request that triggered the send is cancelled.
- Retry only 429 and 5xx. A 4xx is the caller's fault and must fail at once.
- Give up after three attempts and surface the last error.

Done when: a transient failure is retried with a growing delay, a 4xx is not retried and a cancelled request stops the retries.
