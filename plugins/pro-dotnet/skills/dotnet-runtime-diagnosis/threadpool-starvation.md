# Thread pool starvation and hangs

Depth for [SKILL.md](SKILL.md).
Fixing the blocking code once found is in [dotnet-async-and-hosting](../dotnet-async-and-hosting/async-and-cancellation.md).

## What starvation is

The pool runs queued work items on a limited set of threads.
When every thread is blocked and work is still queued the runtime adds threads gradually.
In the Microsoft tutorial the count first rises quickly to 2 to 3 times the processor count and then grows by one or two threads a second until it settles.
Since .NET 6 the pool also detects work items that wait on another task and scales up faster for those, then delays each further thread with a delay that grows in steps to a cap; low physical memory slows injection more.
The rate therefore varies with the runtime version, the processor count and the memory headroom.
A burst of blocked callers turns into minutes of latency while CPU stays low.
The signature is a thread count that climbs well past the core count over a window of minutes, a queue length above zero and low CPU.
Read the shape over the window; do not hold the numbers to one rate.

## Evidence in order

1. Counters over a window of at least two minutes: thread pool thread count, queue length and completed items.
   In .NET 9 and later the meter names are `dotnet.thread_pool.thread.count` and `dotnet.thread_pool.queue.length`.
   Earlier runtimes expose `threadpool-thread-count` and `threadpool-queue-length` as event counters.
   Run `dotnet-counters list` on the target runtime to see the names it has.
2. Where the threads are: `dotnet-stack report -p <pid>` prints a stack per managed thread.
   Count the stacks that end in the same wait.
   A cluster of dozens of threads in `Task.Wait` or `GetResult` under one caller is the finding.
   A suspended async method holds no thread, so the awaited operation does not appear in this report; `dumpasync` in step 3 lists it.
3. What they wait for: a `dotnet-trace` capture with wait events or in a dump `clrthreads`, `clrstack -all` and `dumpasync`.
   `dumpasync` lists pending async state machines, which shows the awaited task that is not completing.
4. Lock contention: `monitor-lock-contention-count` rising points at a lock, not the pool.
   A dump command such as `syncblk` shows who holds it.

## Causes that look the same

| Cause | Distinguishing evidence |
| --- | --- |
| Sync over async on a request path | stacks show `Wait` or `GetResult` above an async method |
| Slow dependency with unbounded concurrency | stacks sit in socket or HTTP read, no `Wait`; calls have no timeout |
| Lock contention | one thread holds a monitor and many wait on it; lock contention counter rises |
| Pool queue filled by long synchronous work | few blocked threads but each runs a long CPU method; CPU is high |
| Deadlock with a synchronization context | request never finishes; usually old ASP.NET, WinForms or a custom context |
| Downstream outage | thread count normal but every call times out; resolve by tracing the call, not the pool |

## Red herrings

- A rising thread count alone does not prove blocking; a healthy burst grows it too.
  Read it together with queue length and CPU.
- A `lock` around a `.Result` call is a lock-contention finding too, not only a pool finding.
- Memory rising during a hang is the queue holding requests plus the stacks of the extra threads, not a leak.
  Check that the GC heap and gen2 count stay flat before saying so.
- A restart clears the symptom and the evidence.
  Capture first if the policy allows.

## Mitigation and fix

- Fix: make the chain async to the top, add timeouts and a concurrency limit on the dependency.
- Stopgap: raise the minimum pool threads (`ThreadPool.SetMinThreads` or `System.Threading.ThreadPool.MinThreads` in `runtimeconfig.json`).
  It removes the slow ramp and keeps the blocking.
  Record an owner, a date and the metric that would let it be removed.
- Shed load: a concurrency limiter or rate limiter in front of the slow path keeps the pool alive.

## When to say you cannot conclude

- Only a CPU graph exists: ask for pool counters.
- A dump exists but was taken after the restart: it shows a healthy process.
- Counters are one snapshot: ask for a window that spans the event.
