# Performance baselines and resilience

Read when a change could make something slower, bigger or less able to survive a failing dependency.

## Performance

A performance claim needs two numbers from the same setup: before and after.
Without a baseline, "it feels faster" and "it is within budget" are both guesses.

1. Pick the metric that the user or the system feels: p95 latency of an endpoint, time to a result, memory at steady state, queries per request.
2. Measure the baseline on the code before the change, on the same machine, the same data size and the same load shape. Run enough repetitions to see the spread. Report the median and a high percentile, not a single run.
3. Measure after. Compare against the spread. A difference inside the noise is not a difference.
4. Decide the budget from the owner's requirement. Never invent one. When none exists, record the baseline and ask.
5. Guard it in CI only where the benchmark is stable. A noisy benchmark in CI teaches the team to ignore it.

Level of test:

- A micro-benchmark for one function, with the warm-up the runtime needs.
- A query count or query plan assertion for N+1 and missing-index risks. This is deterministic and cheap.
- A load test for capacity and tail latency. It needs an environment that matches production closely enough and permission to load it. The bridged `performance-testing` (k6) would cover this, but the current qa-skills row does not install it. It is proposed for the row and not available until the row changes.

Never run a load test against production or a shared environment without the owner's say.
Never quote latency, throughput or cost figures that were not measured here.

## Resilience

A dependency will be slow, down, wrong or duplicate its answers.
The tests prove the code does something sane when that happens.

| Risk | Test | What good looks like |
|---|---|---|
| Dependency never answers | A fake that hangs | A timeout fires and the caller gets a clear error |
| Dependency answers late, after the caller gave up | A fake that answers after the timeout | No double effect. The late answer is discarded or applied once |
| Response lost after the work happened | A transport that completes then throws | A retry does not repeat the effect (idempotency key) |
| Dependency errors in bursts | A fake that fails N times then recovers | Retries use backoff with jitter and a cap. Only idempotent operations retry |
| Dependency stays down | A fake that always fails | A circuit breaker or a fast failure. No unbounded queue. No thread or connection leak |
| Partial failure across steps | Fail step 2 of 3 | State is consistent: rolled back, compensated or resumable |
| Overload | A burst above capacity | Load is shed or queued within a bound. Health stays honest |

Test these as unit or integration tests with fakes at the boundary.
They are deterministic and run on every commit.

Chaos experiments on running systems are a different thing: they need an environment, a blast radius, a stop condition and the owner's approval.
The bridged `chaos-engineering` would cover them, but the current qa-skills row does not install it. It is proposed for the row and not available until the row changes.
From a coding session without such an environment they are unavailable. Say so.

## Native, optional or unavailable

- Native: baseline method, budgets from the owner, query-count assertions and boundary fakes for resilience.
- Not installed by the current qa-skills row, proposed only: bridged `performance-testing` and `chaos-engineering`. Treat both as unavailable until the row carries them.
- Unavailable: load numbers and chaos results without an environment to run them in.
