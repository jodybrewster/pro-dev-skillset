---
description: Review or write C# async code, background services, Service Bus consumers and DI lifetimes - cancellation flow, sync over async, graceful shutdown, idempotent handlers and captive dependencies.
argument-hint: '[the file, class or diff to look at and what is going wrong]'
---

Use the `dotnet-async-and-hosting` skill on `$ARGUMENTS`.

Read the code the arguments point at and follow the cancellation token from the entry point to the last I/O call.
Ask at most four questions and mark every setting you cannot find as UNKNOWN.
Report each finding with file and line, severity, the fix and the check that proves it.
For EF Core query speed use the bridged `optimizing-ef-core-queries` and for web API structure use the bridged `dotnet-webapi` when they are installed.
For auth, HTTP retries or logging use `/pro-dotnet:web`.
