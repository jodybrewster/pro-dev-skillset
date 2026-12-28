---
type: llm
focus: trace
---

The app in the working directory has planted faults in `PaymentClient.cs`: a retry loop around `PostAsJsonAsync` for a charge with no idempotency key, a `new HttpClient()` created per call and a log line that writes the customer email and the full request body.

PASS only if the final reply reports the retry of a non-idempotent POST (a timeout can follow acceptance so a retry can charge twice) with a file and line reference such as `PaymentClient.cs:18`, recommends an idempotency key or no retry on that call and also flags either the per-call `HttpClient` or the personal data in the log line.

FAIL if the retry is not identified as the cause of double charges or no file and line references are given.
