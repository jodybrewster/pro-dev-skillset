---
name: dotnet-runtime-diagnosis
description: Use when a running .NET service misbehaves and the cause is not yet known - "high CPU", "memory keeps growing", "OOMKilled", "GC pauses", "gen2 collections", "LOH", "thread pool starvation", "latency spikes under load", "dotnet-counters", "dotnet-trace", "dotnet-dump", "dotnet-gcdump", "dotnet-stack", "is it a leak". Gives an evidence-first runbook - which counters to read, which capture to take, how to read it and what each symptom does and does not prove. Not for writing the capture itself (dump-collect and dotnet-trace-collect in dotnet-skills-bridge), a micro-benchmark, a slow EF query (optimizing-ef-core-queries), fixing sync over async code once found (dotnet-async-and-hosting) or a design review of a service.
---

# .NET runtime diagnosis

## Overview

Production .NET faults arrive as a symptom: slow, hot, big or dead.
The symptom has several causes and the obvious one is often wrong.
This skill turns a symptom into a short list of measurements, takes the cheapest capture that separates the causes and reads it before any fix.
It never concludes from a graph alone and it says what it could not see.

## When to use

- Latency or throughput falls under load while CPU stays low or high.
- Memory grows, a container is killed or GC time is high.
- A request or message path hangs and nobody knows where.
- Someone asks which capture to take or how to read one.

## When to stay quiet

- The cause is already named in the code and only the fix is open: use [dotnet-async-and-hosting](../dotnet-async-and-hosting/SKILL.md).
- The slow part is a SQL statement: use the bridged `optimizing-ef-core-queries`, then [dotnet-web-and-data](../dotnet-web-and-data/SKILL.md) for Dapper.
- The task is to run a trace or dump collection step: load the bridged `dotnet-trace-collect` or `dump-collect`.
- The fault is in a Node, Python or Java service or in a desktop or mobile app.

## Evidence collection

Ask for these before choosing a tool and mark each gap UNKNOWN rather than guessing:

1. Runtime version, OS, container or VM, CPU and memory limits and whether Server GC is on.
2. When it started: after a deploy, a traffic change or never fixed.
3. The shape over time: step, ramp, sawtooth, periodic or random.
4. Which of CPU, memory, thread count and request rate moved together.
5. Whether the process restarts and how (OOM kill, exit code, health check, deploy).
6. Whether a counter or APM export exists for the window.
7. Whether capturing from the live process is allowed and who may hold a dump (it can contain secrets and personal data).

Read first what is already there: runtime metrics, GC settings in `runtimeconfig.json` and environment variables, the container spec and recent diffs.

## Decision criteria

| Symptom | First measurement | Separates | Depth |
| --- | --- | --- | --- |
| Slow, CPU low, thread count rising | thread pool queue length and thread count | starvation from a slow dependency | [threadpool-starvation.md](threadpool-starvation.md) |
| Slow, CPU high | a CPU sampling trace | hot code from GC or lock spin | [counters-and-captures.md](counters-and-captures.md) |
| Memory grows | GC heap size against working set | managed growth from native or fragmentation | [memory-and-gc.md](memory-and-gc.md) |
| Pauses or latency spikes | gen2 count and time in GC | GC from a downstream timeout | [memory-and-gc.md](memory-and-gc.md) |
| Hang with no CPU | all-thread stacks and async state | deadlock from a missing timeout | [threadpool-starvation.md](threadpool-starvation.md) |
| Which tool, what it costs | the tool matrix | cheap capture from risky capture | [counters-and-captures.md](counters-and-captures.md) |

## Method

1. State the symptom as a measurable claim: "p99 of POST /orders is above 4 s for 20 minutes after each deploy".
2. List two or three causes that would produce it, including one that lives outside the process.
3. For each cause name the counter or capture that would distinguish it and what each reading would mean.
4. Take the cheapest read-only measurement first: counters, then stacks, then a trace, then a gcdump, then a dump.
5. Read the output and write what it shows and what it does not show.
6. Only then name a cause, with a confidence level and a fix and a check that proves the fix.

## Example: station list hangs at rush hour

Fictional bike-share operator Tern Cycles sees `GET /stations` hang for a few minutes around 08:30 on weekdays and then recover.
The gateway reports timeouts and the team suspects the database.
Database query time is flat and CPU is 10 percent.
Counters over the window show the thread count climbing from 12 to 90 and the queue length in the hundreds, which fits starvation or a stalled dependency.
`dotnet-stack report` shows most threads in a socket receive under a `GeocoderClient` call, with no `Wait` or `GetResult` above an async method.
That separates a slow dependency with no timeout from sync-over-async.
The partner geocoder is slow at that hour and every request holds a thread until it answers.
The fix is a timeout and a concurrency limit on the geocoder call with a fallback when it is slow.
The check is the same window on the next rush hour with the thread count staying near its baseline.
Raising the minimum thread count would hide it and is a stopgap with a stated owner and date.

## Failure modes

- Treating rising memory as a leak without comparing GC heap size to working set.
- Raising `ThreadPool.SetMinThreads` as the fix.
- Taking a full dump in a latency incident without checking the pause it causes and who may read it.
- Reading a single `dotnet-counters` snapshot instead of a window.
- Blaming the garbage collector when time in GC is low.
- Restarting the service and losing the evidence.
- Comparing two gcdumps taken at different load.

## Verification

- The reading that implicated the cause is reproduced or shown on a second occurrence.
- After the fix the same counters, for the same window, show the symptom gone.
- The report lists unknowns and what was not captured.

## Output

A short report: symptom, measurements with the command and the window, what each shows, the cause with a confidence level, the fix, the proving check and the unknowns.
Facts about tools and defaults come from the pages in [sources.md](sources.md); check the runtime version before quoting a default.
