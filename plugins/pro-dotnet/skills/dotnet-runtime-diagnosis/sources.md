# Sources

Checked 2026-12-28 by fetching the pages and reading them for facts.
Prose in this skill is original.
Check the page for your runtime version before quoting a default or a counter name.

- Debug thread pool starvation: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-threadpool-starvation
  Used for the starvation signature (thread count climbing, one to two threads a second in the tutorial, faster for blocking Task APIs since .NET 6), the tool order and the .NET 9 meter names.
- Threading config settings: https://learn.microsoft.com/en-us/dotnet/core/runtime-config/threading
  Used for minimum threads and the delayed thread injection in response to blocking work items.
- dotnet-counters: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/dotnet-counters
  Used for monitor and collect and the System.Runtime counter set.
- dotnet-dump: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/dotnet-dump
  Used for collect and analyze.
- dotnet-gcdump: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/dotnet-gcdump
  Used for the object graph capture.
- Debug a memory leak: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-memory-leak
  Used for the compare-two-snapshots method.
- Debug high CPU usage: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/debug-highcpu
  Used for the trace-first approach.
- Garbage collection fundamentals: https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/fundamentals
  Used for generations and the large object heap.
- Garbage collector config settings: https://learn.microsoft.com/en-us/dotnet/core/runtime-config/garbage-collector
  Used for the container hard limit default of 75 percent and Server versus Workstation.
- Workstation vs. server garbage collection: https://learn.microsoft.com/en-us/dotnet/standard/garbage-collection/workstation-server-gc
  Used for Workstation GC always being used on a computer with one logical CPU.

Not verified: the exact gcdump pause cost, the SOS command set on every runtime version (`dumpasync`, `syncblk`, `gcroot`) and the ephemeral container recipe, which depends on the cluster.
