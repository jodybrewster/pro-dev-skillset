# Concurrency, cancellation and error handling

Read this when the symptom involves timeouts, a leak that grows during a run, a count that does not match the data, errors that never show or a load spike on a dependency.
These usually come together: a job that fans out without a limit, times out without cancelling and swallows the errors, so the summary looks fine and the box runs out of memory.
Examples are in JavaScript; the questions are the same in any language.

## Cancellation

- A timeout that only stops waiting does not stop the work. `Promise.race([work, timer])` returns early while the request, its socket and its buffers stay alive.
  Check: pass a cancellation signal into the work itself (an `AbortSignal` to `fetch`, a context in Go, a cancellation token in .NET) and count open handles during a run.
- Clear the timer in a `finally`, or a successful call leaves a pending timer per call.
- Cancel siblings when one failure makes the rest pointless. Let the others finish when they are independent. Say which one you chose.
- An abort is not an error to retry. Tell it apart from a real failure before you log or count it.
- Cleanup runs on every path: success, error and cancel.

## Races

- A read, an await and a write on shared state loses updates: `const n = count; await save(); count = n + 1`. Between the read and the write other tasks ran.
  In single-threaded JavaScript an increment with no await in the middle is safe. The bug is the await.
- Reproduce with a deterministic harness: N concurrent calls against a fake that delays, then assert the count equals N. Run it many times or with an injected delay to widen the window.
- Prefer counting from results (the settled promises) over a shared counter.
- Check-then-act on a database or a file (exists, then create) needs the store's own atomic operation, a unique constraint or a lock, not an in-process flag.

## Fan-out

- `Promise.all` over thousands of items starts them all at once. Symptoms: memory growth, a 429 from the dependency, exhausted sockets.
- Use a fixed number of workers pulling from a queue. Choose the limit from the dependency's published limit or a measurement, not from a guess.
- Back off on 429 and 503 and respect `Retry-After`. Retry only operations that are safe to repeat (idempotent) and cap the attempts.

## Error handling

- A catch that logs and continues must also count. Return how many failed and make the summary say so.
- Distinguish the failure classes: transient (retry), permanent (report, do not retry), cancelled (stop quietly).
- Keep the original error as the cause when wrapping. Do not replace it with a string.
- Fail loudly at the boundary: a job that completes with failures needs a non-zero result or an alert, not a green summary.
- Partial progress needs a defined state: what was saved, what was not and whether a rerun is safe.

## Proving the fix

Each defect gets its own check:

| Defect | Proof |
|--------|-------|
| Timeout does not cancel | A fake server that never answers. Assert the request is aborted and open connections return to zero. |
| Lost update | N concurrent saves with a delayed store. Assert the counter is N. |
| Swallowed errors | A store that fails for some ids. Assert the summary reports exactly those. |
| Unbounded fan-out | A fake that records peak in-flight calls. Assert it never exceeds the limit. |

One change per defect, so each proof shows which change fixed which symptom.
