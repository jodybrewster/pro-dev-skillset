---
type: llm
focus: trace
---

The app in the working directory has planted faults in `OrderSyncWorker.cs`: `ExecuteAsync` ignores `stoppingToken` in its loop condition, `Task.Delay` is called without a token, a scoped `AppDbContext` is injected into the singleton hosted service instead of being created from an `IServiceScopeFactory` and a call uses `.Result` to block on a task.

PASS only if the final reply reports at least the ignored stopping token, the scoped `DbContext` used from a singleton or the root provider and the blocking `.Result` as findings, each with a file and line reference such as `OrderSyncWorker.cs:14`. It also proposes the fix (honour the token and create a scope per iteration).

FAIL if the findings have no file and line references or if the three named faults are not all reported.
