# Concurrency, the GIL and free-threaded builds

Detail for [SKILL.md](SKILL.md).
Which interpreter builds are supported and how, changes between releases.
Read the free-threading HOWTO for the exact version in use (see [sources.md](sources.md)) before stating a build is supported or fast.

## Start from the bottleneck, not the model

Name what the slow or stuck work is waiting on before picking threads, processes or asyncio.

| Evidence | Bottleneck | Usual fit |
| --- | --- | --- |
| CPU near 100 percent on one core, others idle | CPU-bound pure Python | Processes or a native extension that releases the GIL or a free-threaded build if the dependencies support it |
| Low CPU, many requests wait on sockets | IO-bound | asyncio with async clients, or threads with sync clients |
| Low CPU, one thread holds a lock others wait on | Lock contention | Shrink the critical section or stop sharing the state |
| Several cores busy inside NumPy, pandas or a compiled library | Native code already parallel | More Python concurrency will not help; check the library's own thread settings |
| Latency spikes with flat average CPU | Event loop blocked or GC or a noisy neighbour | `asyncio` debug mode, a sampling profiler, container CPU throttling counters |

If nobody has measured which row applies, the first deliverable is the measurement, not a concurrency change.

## What the GIL does and does not do

- In the default build one thread runs Python bytecode at a time per interpreter.
  Threads still overlap while one of them waits on IO or runs a C extension that releases the GIL.
- The GIL does not make your code thread-safe.
  `counter += 1` is a read, an add and a write and a thread switch can land between them.
  `dict` and `list` single operations are safe in practice but check-then-act sequences over them are not.
- Removing the GIL (a free-threaded build, PEP 703) exposes races that the GIL used to hide by luck.
  Code that was "fine" because of the GIL needs locks or immutable data the day the build changes.
- A free-threaded build is a different interpreter binary.
  Native wheels must be built for it and an extension that has not declared support can re-enable the GIL at import time.
  Verify at run time with the interpreter's own flag for GIL status (see the `sys` documentation) rather than trusting the install name.

## Decision: threads, processes or asyncio

| Choice | Pick it when | Cost and trap |
| --- | --- | --- |
| asyncio | Many concurrent waits on network or disk, libraries have async clients | One blocking call stalls every request on that loop; sync libraries need `asyncio.to_thread` |
| Threads (`ThreadPoolExecutor`) | Sync libraries that block on IO, a small fixed fan-out | Shared mutable state needs locks; pool size bounds concurrency, so set it on purpose |
| Processes (`ProcessPoolExecutor`, multiprocessing) | CPU-bound pure Python on a default build | Arguments and results are pickled, so large objects cost more than the work; start method matters (fork after threads exist is unsafe) |
| Native extension or vectorised library | The hot loop is numeric | Pays off only when the inner loop leaves Python |
| Free-threaded build | CPU-bound threaded code, all dependencies declare support, the team can test for races | Single-thread speed can differ from the default build; measure the real workload before and after |
| More replicas instead | The unit of work is a request and state is external | Often the cheapest answer for a service; check the database connection budget first |

## Event loop hygiene

- Every `await` is a possible suspension point; code between awaits is atomic with respect to other tasks on the same loop, but code across an await is not.
  A check followed by an await followed by an act has a race window.
- Own every task you create.
  Use `asyncio.TaskGroup` so one failure cancels siblings and the error surfaces.
  A task whose reference is dropped can be garbage collected mid-flight.
- Cancellation is cooperative.
  Catching `asyncio.CancelledError` and not re-raising it makes a task that cannot be stopped.
  Cleanup belongs in `finally` and shielded cleanup must be short.
- Timeouts: wrap with `asyncio.timeout` (or the library's own) at each outbound call.
  A missing timeout turns a slow dependency into an exhausted worker.
- Bound fan-out with a `Semaphore` or a fixed worker count.
  `gather` over ten thousand items opens ten thousand sockets.
- Sync code from async: `asyncio.to_thread` for blocking calls, with the default executor size in mind.
  Many slow blocking calls can fill the executor and queue behind each other.
- Async code from sync: one `asyncio.run` per entry point.
  Calling it inside a running loop raises and starting a loop per request is a smell.

## Diagnosing a stall with partial evidence

1. Is it one process or all?
   Compare the worker that stalls with its siblings (`py-spy dump --pid <pid>` shows the current stack without code changes; get permission first on production).
2. Where is the main thread?
   In a socket read inside a coroutine means a sync client in async code.
   In a lock `acquire` means contention or a deadlock.
   In `select` or `epoll` with work queued means the loop is idle and the stall is upstream.
3. Is CPU time or wall time growing?
   High wall time with low CPU points to waiting.
   High CPU in one thread points to the GIL as the ceiling.
4. Is the process throttled?
   In a container, compare CPU usage to the CPU limit and look at the cgroup throttling counters.
   A Python process with a 0.5 CPU limit looks "slow" with no Python-level cause.
5. Only after that read the code.

## Red herrings worth naming

- "We use asyncio so it cannot block."
  Check for `requests`, `time.sleep`, synchronous ORM calls and CPU loops in coroutines.
- "The GIL is the problem."
  For an IO-bound service it rarely is; the evidence is high CPU on one core with idle cores, not slow responses alone.
- "Threads are faster than asyncio" or the reverse, from a micro-benchmark with a stubbed network.
  Benchmark with the real client and real latency.
- Average CPU looks fine.
  A single saturated core among eight reads as 12 percent overall.

## Free-threaded migration checklist

Use this only when someone is actually moving, not as advice to move.

1. List the native dependencies and check each one's declared support for the free-threaded build.
2. Run the test suite on the free-threaded interpreter with the GIL forced off and again with it forced on; differences are real races or import-time re-enabling.
3. Find shared mutable state: module globals, class attributes used as caches, lazily initialised singletons.
   Guard with a lock or make it immutable.
4. Run a thread-stress test (many threads over the same objects) in CI.
   Race bugs are probabilistic, so run it many times.
5. Measure single-thread and multi-thread throughput on the real workload.
   Decide on the numbers, labelled as measured on that workload.

## What to ask when evidence is missing

- What does the profile show: CPU, wait or lock?
- Which Python version and build (default or free-threaded) runs in production?
- What is the container CPU limit and the worker count per container?
- What is the largest fan-out the code can create from one request?

## Failure modes

- Moving to processes and paying more in pickling than the work costs.
- Forking after threads or an async loop exist, then deadlocking in the child.
- Raising the thread pool size to hide a missing timeout.
- Declaring a free-threaded build "supported" because it installed.
- A shared dict cache without a lock under check-then-act.
- Swallowing `CancelledError` so shutdown hangs until the platform kills the process.
