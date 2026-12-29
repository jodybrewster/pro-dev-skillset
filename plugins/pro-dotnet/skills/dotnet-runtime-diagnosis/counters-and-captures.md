# Counters, traces and dumps

Depth for [SKILL.md](SKILL.md).
Running the captures is covered by the bridged `dotnet-trace-collect` and `dump-collect` when installed.
This note decides which capture to take and how to read it.

## Tool matrix

| Tool | Answers | Cost and risk | Needs |
| --- | --- | --- | --- |
| `dotnet-counters monitor` or `collect` | Trends: CPU, GC, pool, request rate | very low | access to the process (same user and a shared tmp or diagnostics port) |
| `dotnet-stack report` | Where every managed thread is right now | brief pause | same |
| `dotnet-trace collect` | Where time goes, GC events, wait events | low to moderate, grows with providers | same |
| `dotnet-gcdump collect` | Managed object graph by type | a full GC pause | same |
| `dotnet-dump collect` | Everything, offline | long pause, large file, holds secrets | same, plus disk |
| Event pipe in app (EventListener, OpenTelemetry runtime instrumentation) | Continuous metrics | low | code or config |

Order: counters, stacks, trace, gcdump, dump.
Move to a heavier tool only when the lighter one cannot separate the causes.

## Containers

- The tool must run in the same container or share the diagnostic socket directory.
  A distroless image has no shell; use an ephemeral debug container with the process namespace shared or build a diagnostics image variant.
- Read-only filesystems need a writable path for dumps and traces.
- Record the container memory limit before collecting a dump: the dump needs about the process size on disk.

## Reading a CPU trace

1. Open the trace in a viewer that shows a call tree by inclusive time.
2. Find the top inclusive frames under request handling.
3. Check whether GC frames dominate (then follow [memory-and-gc.md](memory-and-gc.md)) or lock waits (then threads).
4. Compare to a trace from a healthy period when one exists; a hot frame in both is not the regression.

## Counters worth reading

- CPU usage, working set, GC heap size, allocation rate, gen0, gen1 and gen2 counts, time in GC, exception count, thread pool thread count and queue length, lock contention count and for ASP.NET Core the current requests and failed requests.
- Exception count rising fast can be the cost: first-chance exceptions used as control flow are slow.
- Names differ between runtimes (EventCounters before .NET 9, meters from .NET 9); list them with `dotnet-counters list`.

## Safe handling

- Ask before taking a dump and say where it will be stored and who may open it.
- Treat a trace as sensitive: it can contain URLs and parameters.
- Do not attach a dump to a ticket.
- Keep the capture command, the time window and the runtime version with the capture.
