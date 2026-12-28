# Diagnosing event loop delay, CPU and memory in Node

Depth for [SKILL.md](SKILL.md).
Code-level patterns that block the loop are in [async-and-cancellation.md](async-and-cancellation.md).
This note is for a live process where the cause is not known.
Flags and APIs as documented on 2026-12-28; check the Node version in `engines`.

## Symptom to first measurement

| Symptom | First measurement | Why |
| --- | --- | --- |
| Latency spikes with low average CPU | event loop delay histogram | spikes are queued callbacks, not slow handlers |
| High CPU | CPU profile | shows the hot function, the cause of which may be GC |
| Memory climbs | `process.memoryUsage()` fields over time | separates JS heap from buffers and native memory |
| Requests stall while the loop is idle | libuv threadpool use and outbound sockets | the work may be waiting in the pool or on a dependency |
| Container killed | RSS against the limit and `--max-old-space-size` | heap limit and container limit are different numbers |

## Event loop delay

- Record it with `perf_hooks.monitorEventLoopDelay({ resolution: 20 })` and export p50, p99 and max as a metric.
  Enable it, read `percentiles`, then reset on an interval.
- Delay above tens of milliseconds at p99 means something ran too long or the process was starved of CPU.
- Tell the two apart: a CPU limit in a container throttles the process, so check throttling counters before blaming code.
- Find the blocker with a CPU profile taken during the spike (below), not with logging.

## CPU profiles

- `node --cpu-prof app.js` writes a `.cpuprofile` on exit; use `--cpu-prof-dir` for the location.
  For a service that does not exit, start with `--inspect` and take a profile from DevTools or an inspector client for a short window.
- Read the profile as a call tree by self time, then by total time.
  A hot `JSON.parse`, regular expression, `crypto` call or synchronous `fs` call is the typical finding.
- A high share in "(garbage collector)" means allocation churn; go to the memory section.
- Profile under realistic load for 30 to 60 seconds; a profile of an idle process proves nothing.

## Memory

1. `process.memoryUsage()` gives `rss`, `heapTotal`, `heapUsed`, `external` and `arrayBuffers`.
   `rss` growing with `heapUsed` flat means buffers, native add-ons or fragmentation, not JS objects.
2. `--max-old-space-size` sets the JS old-space limit.
   Size it below the container limit with room for buffers and native memory; a heap limit equal to the container limit invites a kill before a clean error.
   Check the CLI page for the percentage-based option on your version.
3. Heap snapshots: `v8.writeHeapSnapshot()`, `--heapsnapshot-signal=SIGUSR2` or DevTools.
   Creating one blocks the loop and needs memory of about twice the heap, so doing it in a nearly-full container can kill the process.
   `--heapsnapshot-near-heap-limit=<n>` writes snapshots as the limit approaches.
4. The three-snapshot technique: snapshot after warm-up, drive a known amount of traffic, snapshot, drive the same traffic, snapshot.
   Objects that grow by the same count in each interval are retained per request; open the "objects allocated between snapshots" comparison and read the retainers.
5. Common retainers: module-level maps used as caches without a bound, listeners added per request and never removed, closures holding request objects, timers not cleared, `AsyncLocalStorage` stores kept alive by long-lived promises, unbounded queues.
6. `--trace-gc` shows collection frequency and pause; frequent major collections with a flat live size is churn, not a leak.

## libuv threadpool

- File system calls, asynchronous `crypto` calls such as `pbkdf2` and `scrypt`, `dns.lookup` and `zlib` use a fixed-size pool.
  The documented default size is four; `UV_THREADPOOL_SIZE` changes it.
- Signature: loop delay is normal, CPU is low and requests that touch these APIs are slow while others are fast.
  Many concurrent `bcrypt` or `zlib` calls starving DNS lookups is the classic case.
- Fix by limiting concurrency, moving work to worker threads or raising the size with a measurement.

## Diagnostic reports and snapshots

- `--report-on-signal` or `process.report.writeReport()` writes a JSON report with stacks, handles and memory without stopping the process for long; useful in a container where a debugger is not attached.
- A report, a profile and a snapshot can contain environment variables, request data and secrets.
  Say where the file is written and who may read it.

## Red herrings

- High `heapTotal` after a spike is the heap not yet returned to the OS; look at `heapUsed` after a forced collection in a test, not at `heapTotal`.
- A growing `rss` that stops at a plateau is a cache or a heap that reached its limit, not necessarily a leak.
- A slow database query shows as an idle loop and a slow request; the profile will look healthy.
- Adding `await` does not unblock a synchronous loop that runs before it.

## Fix order

1. State the cause with the evidence and a confidence level.
2. Fix the smallest cause (bound the cache, stream instead of buffering, move the CPU work to a worker, cap concurrency).
3. Add a metric that would have caught it: loop delay p99, heap used after GC, pool queue depth.
4. Re-measure with the same load and report the numbers.

## When to say you cannot conclude

- Only an average latency graph exists: ask for percentile loop delay and CPU.
- A single heap snapshot: ask for two or three at the same load.
- A profile taken on a developer laptop: it shows the laptop.
