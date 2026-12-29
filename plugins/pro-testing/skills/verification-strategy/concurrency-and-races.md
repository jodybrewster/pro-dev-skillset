# Concurrency and races

Read when two requests, two workers or two events can touch the same state or when a request can arrive twice.

## The usual shapes

- Check then act: read stock, test it, write stock. Two requests both pass the check.
- Lost update: two read-modify-write cycles and the second overwrites the first.
- Double submit and retry: the same intent arrives twice because a response was lost, a user clicked twice or a queue redelivered.
- Ordering: event B processed before event A.
- Deadlock: two transactions take the same locks in opposite order.
- Cache and store disagree after a write.

## Make the failure repeatable first

A race that appears one run in fifty is not tested. It is hoped about.
Control the interleaving instead of waiting for it.

1. Find the shared state and the gap between the read and the write.
2. Make the gap a known yield point. In a single-threaded runtime, an `await` inside the store gives a deterministic interleaving when two calls start together with `Promise.all`. Where the harness allows it, use a barrier or a latch so both requests have read before either writes.
3. Assert the invariant, not a timing: sold units never exceed stock, one logical order is one stored order, balance equals the sum of entries.
4. Run it over many seeded inputs. A property test with a small seeded generator and a printed seed finds the sizes a hand-picked case misses.
5. Never use `sleep` to line threads up. It passes on a fast machine and hides the bug on a slow one.

Where the shared state is a real database, the unit-level race above shows the application logic is wrong but not that the fix works on the engine.
Add one integration test with two real connections and run it enough times to see the fix hold.

## Fixes the tests should point at

- Make the check and the write one atomic step: a conditional update (`UPDATE ... SET n = n - :q WHERE sku = :s AND n >= :q` and check the affected row count), a compare-and-set, an optimistic version column or a lock held across both.
- Let a unique constraint be the final arbiter for anything that must happen once.
- Take locks in one global order.
- Do not fix it with a longer retry, a smaller batch or a sleep.

## Idempotency checklist

For any operation a client may repeat:

1. Same key and same payload twice gives one effect and the first answer.
2. The effect is not only the stored row. Stock, emails, events published and money moved are one each.
3. Same key and a different payload is rejected, not silently merged.
4. Same key arriving while the first is still running: one wins. Needs a unique constraint or a lock. A lookup-then-insert is not enough.
5. The key is created once per logical action, before the retry loop. A key made inside the loop is a new key per attempt.
6. The key outlives the longest retry and redelivery window.

Items 1, 2 and 5 are covered in `tests/fixtures/testing`. Items 3, 4 and 6 are open there and listed as residual risk in `worked-test-plan.md`.

## Failure injection for retries

To test a retry you need the response lost after the work happened.
Wrap the service in a transport that completes the call and then throws a timeout.
A transport that fails before the call proves nothing about duplicates.

## Native, optional or unavailable

- Native: deterministic interleaving in the project's own runner.
- Optional: none bridged. Race detectors and schedule explorers, such as the Go `-race` flag, are language tools the project must adopt.
- Unavailable: finding a race in code with no seam to control its interleaving. Say which seam would need to exist.
