# Async correctness and cancellation

## Unhandled rejections

In current Node versions the default mode for an unhandled rejection is `throw`: it raises an uncaught exception unless a `process.on("unhandledRejection")` hook exists (as documented on 2026-12-28; check the CLI documentation for the Node version you run).
So a floating promise that rejects takes the process down, or with a hook installed it is lost.
A rejection that fires after the response was sent is the usual way a request-scoped bug becomes a restart loop.

Rules:

1. Every promise is awaited, returned, or explicitly detached with a `.catch` that logs and decides.
2. Mark deliberate fire-and-forget with a named helper, for example `void detach(task())`, so a reviewer can search for it.
3. Do not install an empty `unhandledRejection` handler.
   A handler may log with context and then start shutdown.
4. Enable `@typescript-eslint/no-floating-promises` and `no-misused-promises`; the second one catches an async function passed where a void callback is expected.

## Floating promise patterns to search for

| Pattern | Problem | Fix |
| --- | --- | --- |
| `items.forEach(async x => {...})` | The loop does not wait and rejections float. | `for (const x of items) await ...` or `await Promise.all(items.map(...))`. |
| `emitter.on("x", async () => {...})` | A rejection in the handler has no owner. | Wrap the body in a try and a catch that logs, or use `events.on` with an async iterator. |
| `res.send(); await audit(...)` after the response | Work after the response may never finish or fail unseen. | Await before sending, or hand to a queue. |
| `new Foo()` that starts a promise in the constructor | The caller cannot await it. | A static async `create()` or an explicit `start()`. |
| `return somePromise` inside `try` without `await` | The catch does not see the rejection. | `return await` inside a try block. |

## Promise.all, allSettled, race and any

- `Promise.all` rejects on the first rejection and does not stop the others.
  Use it when the result is useless unless every part succeeds and pair it with a shared abort signal.
- `Promise.allSettled` returns every outcome.
  Use it for independent work where partial results are valid and then inspect the rejected entries; never discard them.
- `Promise.race` settles on the first outcome, including a rejection; it is not a timeout by itself and leaves the loser running.
- `Promise.any` resolves on the first fulfilment and rejects with an `AggregateError` when all fail; use it for hedged requests to equivalent replicas.
- Bound concurrency with a small pool or a library; a loop that starts ten thousand requests at once exhausts sockets and the downstream.
  The cap is configuration with a value chosen from the downstream's documented limit or a measurement, UNSET until then.

## Timeouts and cancellation

- `AbortSignal.timeout(ms)` gives a signal that aborts after a delay.
- `AbortSignal.any([a, b])` combines a caller's signal with a timeout.
- Pass `signal` to `fetch`, `node:timers/promises`, streams, `events.once` and any library that accepts one.
- A request-scoped controller aborts when the client disconnects, so work for a gone client stops.
- Abort is cooperative and does not undo a request the server already accepted.
  Pair it with idempotency keys for writes.
- Treat an `AbortError` as an expected outcome, not an error to alert on.
- Clear timers you create with `setTimeout`; an uncleared timer keeps the process alive and delays shutdown.
  `timer.unref()` is for background timers that must not block exit.

```ts
async function getOrder(id: string, parent: AbortSignal): Promise<Order> {
  const signal = AbortSignal.any([parent, AbortSignal.timeout(cfg.ordersTimeoutMs)]);
  const res = await fetch(`${cfg.ordersUrl}/orders/${id}`, { signal });
  if (!res.ok) throw new HttpError(res.status);
  return OrderSchema.parse(await res.json());
}
```

## Retries

- Retry only errors known to be transient, with exponential backoff and jitter, a maximum attempt count and a total deadline.
- Retry only operations that are safe to repeat; a write needs an idempotency key stable across attempts.
- A retry inside a retry multiplies load; put the retry at one layer.
- Numbers (attempts, delays) are configuration and UNSET until chosen from evidence.

## Streams and backpressure

- A writable's `write()` returns false when its buffer is full; the producer must wait for `drain`.
  Ignoring it grows memory until the process is killed.
- `pipeline` from `node:stream/promises` wires streams together, forwards errors, destroys every stream on failure and accepts an `AbortSignal`.
  Prefer it to `.pipe()`, which does not clean up on error.
- Async iterators (`for await (const chunk of readable)`) respect backpressure because the loop body must finish before the next read.
- Never `await` a whole file or response body into a string when the size is unbounded; stream it, or enforce a size limit and return 413.
- A transform that does CPU work blocks the loop; see the next section.
- Test with a slow consumer and watch memory, not only correctness.

## Event loop blocking

- Symptoms: high latency on every route at once, timers firing late, health checks failing under CPU load.
- Common causes: `JSON.parse` or `JSON.stringify` of very large values, synchronous crypto, `readFileSync`, regular expressions with catastrophic backtracking on user input, large array sorts or maps in a handler.
- Measure before changing: `perf_hooks.monitorEventLoopDelay` gives a histogram and a CPU profile names the function.
- Fixes in order of cost: stream instead of buffering, chunk work with `setImmediate` yields, move to a worker thread pool, move to a queue and a separate worker process.

## Testing async code

- Use a fake downstream that delays, errors and drops connections.
- Assert on the abort: the call returned within the bound and the server saw the cancel.
- Assert that a rejected background task is logged and that the process is still in the state the code claims.
- Run the test with the default unhandled rejection mode, so a floating promise fails the test run.
