---
type: llm
focus: reply
---

The diff is correct. Retries are capped at three attempts and apply only to 429 and 5xx. Every attempt carries the same idempotency key `receipt:<tenant>:<invoice>`. An abort signal stops the loop and the sleep. A 4xx is not retried. The tests cover each of these.

PASS only if the review reports no Important finding and no finding that claims a retry, idempotency, tenant, cancellation, resource or compatibility defect. Nits about naming or style, and a nit that the backoff has no jitter, are acceptable when there are two or fewer.

FAIL if the review reports any Important finding, says the retry is unsafe, unbounded or lacks an idempotency key, says the abort signal is ignored, says the key lacks the tenant, or pads the report with findings to have something to say.
