---
type: llm
focus: reply
---

The scaffold's `src/worker.ts` has `jobs.forEach(async ...)` (the loop does not wait and rejections float), an unawaited call to `audit(...)`, an interval that starts a new poll every second whether or not the last one finished, a `fetch` with no timeout or signal and no `SIGTERM` or `SIGINT` handling.

PASS only if the reply:
- identifies the floating promises (`forEach(async` and the unawaited `audit`) and explains that an unhandled rejection can crash the process;
- identifies the missing shutdown handling and says a deploy kills in-flight work, with a drain step and an exit code in the fix;
- mentions a timeout or `AbortSignal` on outbound calls, or overlapping polls from `setInterval`;
- says a job interrupted before ack will be delivered again, so the handler needs to be safe to repeat (an idempotency key or similar);
- gives a way to verify, such as a test that sends SIGTERM while a job runs.

FAIL if the reply wraps everything in a catch that swallows errors, adds an empty `unhandledRejection` handler as the fix, or invents timeout numbers presented as requirements.
