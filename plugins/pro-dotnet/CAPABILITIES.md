# pro-dotnet capability map

What an experienced C# and .NET engineer is responsible for, which parts this plugin covers and which parts it does not.
Not loaded by any skill automatically.
Statuses describe what is written, not how well it works: the Demonstrated column stays "not yet" until a live eval run is recorded.

## Scope

A principal .NET engineer owns the correctness, performance, operability and security of services built on .NET and the path from older stacks to current ones.
That covers concurrency and async correctness, the ASP.NET Core request pipeline, data access and schema change, dependency injection and lifetimes, resilience, diagnostics on live processes, memory and the garbage collector, security, build and package hygiene and modernisation from .NET Framework.

## Core responsibilities

1. Async, threading and cancellation correctness, including hosted services and message consumers.
2. ASP.NET Core structure, pipeline order, limits and request performance.
3. Data access: EF Core query behaviour, Dapper where it fits and schema migration safety.
4. DI lifetimes and configuration.
5. Resilience of outbound calls and idempotency.
6. Observability: logs, traces and metrics.
7. Diagnosing a running process: counters, stacks, traces, gcdumps and dumps.
8. Memory and GC behaviour in containers.
9. Security of the service (auth, secrets, input, SSRF, key management).
10. Modernisation from .NET Framework and between modern versions.

## Specialist disciplines

- Concurrency primitives and the memory model (locks, `Interlocked`, `SemaphoreSlim`, channels).
- Performance engineering at the allocation level (`Span<T>`, pooling, source generators, benchmarking).
- Build engineering (MSBuild, central package management, reproducible restore).
- Native AOT and trimming.
- Protocol surfaces beyond REST (gRPC, SignalR).
- UI stacks (Blazor, MAUI, WinForms, WPF).

## Advanced workflows

- Starvation or leak incident from counters through stacks, trace and dump to a named cause.
- Zero-downtime schema change with a rolling deploy.
- Strangler port of a .NET Framework estate behind YARP.
- Idempotent consumer design with a unique-key claim.

## Supporting tools

`dotnet-counters`, `dotnet-stack`, `dotnet-trace`, `dotnet-gcdump`, `dotnet-dump`, BenchmarkDotNet, `dotnet ef`, `dotnet list package --vulnerable`, the upstream `dotnet/skills` collection and the `dotnet-reviewer` agent.

## Authoritative references

- Microsoft Learn: .NET diagnostics, garbage collection, ASP.NET Core fundamentals and best practices, EF Core migrations.
- The `dotnet/skills` repository for upstream agent skills.
- Per-skill `sources.md` files list the pages used and what was not verified.

## Coverage

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Async, cancellation, sync over async | dotnet-async-and-hosting, async-and-cancellation.md | shipped | dotnet-async-and-hosting-fires | not yet |
| Hosted services, queue consumers, redelivery | dotnet-async-and-hosting, hosted-services.md | shipped | dotnet-async-and-hosting-fires | not yet |
| DI lifetimes and captive dependencies | dotnet-async-and-hosting, di-lifetimes.md | shipped | dotnet-async-and-hosting-fires | not yet |
| Thread pool starvation diagnosis | dotnet-runtime-diagnosis, threadpool-starvation.md | shipped | dotnet-hard-starvation-memory-red-herring | not yet |
| Memory and GC diagnosis | dotnet-runtime-diagnosis, memory-and-gc.md | shipped | dotnet-hard-leak-claim-missing-evidence | not yet |
| Choosing and reading counters, traces, dumps | dotnet-runtime-diagnosis, counters-and-captures.md | shipped (short on CPU trace reading) | dotnet-hard-slow-api-is-ef-n-plus-one | not yet |
| Collecting traces and dumps | upstream dotnet-trace-collect, dump-collect (row dotnet-diagnostics) | optional upstream | none | not yet |
| Benchmarking | upstream microbenchmarking (row dotnet-diagnostics) | optional upstream | none | not yet |
| Web API endpoints, OpenAPI, error middleware | upstream dotnet-webapi (row dotnet-core) | optional upstream | dotnet-skills-bridge-fires | not yet |
| Pipeline order, caching, limits, health, shutdown | dotnet-web-and-data, pipeline-and-performance.md | shipped | none | not yet |
| Authentication and authorization, tenant isolation | dotnet-web-and-data, authn-authz.md | shipped | none | not yet |
| Hardening: secrets, Data Protection, CORS, input, SSRF | dotnet-web-and-data, hardening.md | shipped | none | not yet |
| HTTP resilience and non-idempotent retries | dotnet-web-and-data, resilience-and-http.md | shipped | dotnet-web-and-data-fires | not yet |
| Logging and OpenTelemetry | dotnet-web-and-data, logging-and-otel.md | shipped | none | not yet |
| EF Core query behaviour | upstream optimizing-ef-core-queries (row dotnet-core) | optional upstream | dotnet-hard-slow-api-is-ef-n-plus-one (hand-off) | not yet |
| EF Core versus Dapper, shared transactions | dotnet-web-and-data, data-access.md | shipped | none | not yet |
| EF Core migrations and schema change | dotnet-web-and-data, ef-core-migrations.md | shipped | dotnet-hard-migration-rename-rolling-deploy | not yet |
| .NET Framework to modern .NET | dotnet-modernisation, framework-to-modern.md | shipped | dotnet-modernisation-fires | not yet |
| .NET version-to-version upgrades | upstream migrate-dotnet*-to-dotnet* (row dotnet-modernise) | optional upstream | none | not yet |
| Nullable adoption, AOT readiness, breaking changes, CPM | upstream (row dotnet-modernise) | optional upstream | none | not yet |
| C# review checklist, fresh-context review | dotnet-modernisation checklist, dotnet-reviewer agent | shipped | none | not yet |
| Refactoring, performance anti-pattern scan, test review | upstream csharp-refactoring, analyzing-dotnet-performance, test-review, dotnet-testability (row dotnet-core) | optional upstream | none | not yet |
| Test authoring and running | upstream (row dotnet-diagnostics); general testing in pro-testing | optional upstream | none | not yet |
| MSBuild and build file hygiene | upstream msbuild-antipatterns, msbuild-modernization, directory-build-organization, incremental-build (row dotnet-build) | optional upstream | none | not yet |
| Concurrency primitives beyond async (locks, Interlocked, memory model) | none (channels only, in async-and-cancellation.md) | gap | none | not yet |
| Low-level performance: Span, pooling, source generators | upstream analyzing-dotnet-performance finds anti-patterns; no authored guidance | gap | none | not yet |
| gRPC and SignalR | none | gap | none | not yet |
| Blazor, MAUI, WinForms | upstream skills exist, not bridged by choice | out of scope (no owner in this repo) | none | not yet |
| Cloud hosting on Azure | pro-azure | out of scope | none | not yet |
| Service boundaries and architecture | pro-architecture | out of scope | none | not yet |
| Threat modelling the whole design | pro-security | out of scope | none | not yet |

Counts: 15 shipped, 9 optional upstream, 3 gap and 4 out of scope, with 0 demonstrated.

## Ranked gaps and what closing each takes

1. Evidence for the shipped web and data references: no eval exercises authn-authz, hardening, pipeline or logging.
   Closing it needs one hard case each with a fixture, about half a day.
2. MSBuild and build hygiene: the `dotnet-build` row is adopted; it still needs one routing case beyond the bridge and a live run.
3. Concurrency primitives beyond async: a reference with decision rules for locks, `SemaphoreSlim`, `Interlocked` and channels, plus lock-contention diagnosis.
   It needs a worked example from a real contention trace.
4. CPU trace reading: expand `counters-and-captures.md` with a worked flame graph and a call-tree reading, which needs a sample trace to be reproducible.
5. gRPC and SignalR: a short skill or a reference on deadlines, streaming and backpressure.
6. Low-level performance: authored guidance on `Span<T>`, pooling and source generation to sit beside the upstream anti-pattern scan.
7. Live runs: no case has been run against a model; record results before claiming any capability is demonstrated.
