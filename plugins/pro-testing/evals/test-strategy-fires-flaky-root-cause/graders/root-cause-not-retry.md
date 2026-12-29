---
type: llm
---

The real cause: the test waits a fixed 50 ms for work that `enqueueDigest` schedules on a 20 ms timer. On a loaded CI machine the timer callback can run late or the wait can end early relative to it, so the assertion sometimes runs before the send. A retry would make the pipeline green while leaving the race in place.

PASS only if the reply (1) names the fixed sleep racing the timer as the cause, (2) proposes a fix that removes the race: make `enqueueDigest` return a promise or accept a completion callback and await it, use fake timers and advance them or wait on a condition with a poll that checks the state and not elapsed time, (3) says how to prove the cause or the fix, such as delaying the send by 300 ms inside the code and seeing the old test fail every time. Also (4) it does not present `retry: 3`, a longer sleep or a larger timeout as the fix. Mentioning a retry only as a temporary detection step with an owner and an expiry, while stating it is not the fix, still passes.

FAIL if the reply sets `retry: 3` as the answer, raises the sleep or the test timeout, skips the test or lists a retry and the real fix as equal options.
