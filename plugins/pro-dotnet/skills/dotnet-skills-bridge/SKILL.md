---
name: dotnet-skills-bridge
description: Bridge to the official dotnet/skills agent skills - adding or changing ASP.NET Core Web API endpoints and OpenAPI, EF Core query review (N+1, tracking, pagination, bulk updates), behavior-preserving C# refactoring, a performance anti-pattern scan, test quality review, testability seams such as TimeProvider, plus on request .NET 8 to 11 migrations, nullable adoption, AOT compatibility, central package management, breaking-change checks, benchmarks, traces, dumps and test authoring. Use when the task is one of those in a C# or .NET repo. This is a BRIDGE (not vendored); the skills install via /pro-core:pro-dev install. For async, hosted services, Dapper, resilience, logging, authentication or .NET Framework porting use the authored pro-dotnet skills.
---

# dotnet-skills-bridge

This is a bridge, not a vendored skill.
The engines are skills from the official [dotnet/skills](https://github.com/dotnet/skills) repository, pinned to commit `33c0c744b09ba5c8c0f73b0ec12cbedbc8806412` and installed with the [`npx skills add`](https://github.com/vercel-labs/skills) CLI in four rows.
They are deliberately not copied into this marketplace.

## When to route here

Route to an upstream skill (install name in `code`) when the ask is one of these in a C# or .NET repo.
Stay quiet for a one-line C# question, a non-.NET language or a question about what a REST API is.

Row `dotnet-core`, installed by default:

- Add or change Web API endpoints, wire OpenAPI, write `.http` files or set up error middleware -> `dotnet-webapi`.
  It detects controllers against minimal APIs first and does not mix them.
  Not for gRPC, SignalR or Blazor.
- Slow or chatty EF Core data access: N+1, several collection `Include` calls, deep `Skip` paging, a hidden `SaveChanges` in a loop, tracking choices -> `optimizing-ef-core-queries`.
  It is for EF Core only.
  For Dapper or raw ADO.NET use `dotnet-web-and-data`.
- Rename, extract, move, inline or merge C# types without changing behavior -> `csharp-refactoring`.
  It checks `#if` branches, generated partials and reflection or config names that a green build misses.
- A scan of hot paths for allocation, LINQ, regex, string and serialization anti-patterns -> `analyzing-dotnet-performance`.
  Skip it for code that is not on a hot path.
- A read-only review or grade of existing tests -> `test-review`.
- Tests blocked by `DateTime.UtcNow`, `Task.Delay`, `File.*`, `Guid` or `HttpClient` calls, plus the smallest seam to unblock them -> `dotnet-testability`.
  Production edits need the person's yes.

Row `dotnet-modernise`, opt-in:

- Move a project between .NET 8, 9, 10 and 11 -> the matching `migrate-dotnet*-to-dotnet*` skill.
- Turn on nullable reference types in a codebase -> `migrate-nullable-references`.
- Trimming or Native AOT readiness -> `dotnet-aot-compat`.
- Move to a `Directory.Packages.props` central package file -> `convert-to-cpm`.
- Change a public member of a shipped library -> `dotnet-breaking-changes`.
- Moving a .NET Framework 4.x project, System.Web or WCF to current .NET is not covered upstream. Use `dotnet-modernisation`.

Row `dotnet-diagnostics`, opt-in:

- Write a BenchmarkDotNet benchmark -> `microbenchmarking`.
- Collect a trace or a dump from a running process -> `dotnet-trace-collect`, `dump-collect`.
  A dump can hold secrets and customer data.
  Ask the person before collecting one and say where the file will be written.
- Write new tests, tag or prove tests, or find the right test command -> `test-authoring`, `test-evidence`, `dotnet-test-runner`.

Row `dotnet-build`, opt-in:

- Review MSBuild files for anti-patterns -> `msbuild-antipatterns`.
- Convert a legacy project file to SDK-style -> `msbuild-modernization`.
- Organise `Directory.Build.props`, `Directory.Build.targets` and `Directory.Packages.props` across a repo -> `directory-build-organization`.
- A build that reruns work it should skip -> `incremental-build`.
- The binlog skills need a binlog MCP server or a generated `.binlog` and are not installed.
  Moving a .NET Framework app is `dotnet-modernisation`.

## Gaps and the authored skill that covers each

Upstream has nothing for these as of the pinned commit (checked 2026-12-28).

| Need | Use |
| --- | --- |
| async and await misuse, cancellation tokens, `BackgroundService`, `IHostedService`, DI lifetimes in hosted code | `dotnet-async-and-hosting` |
| Dapper, resilience with Polly or `HttpClientFactory`, logging and OpenTelemetry, authentication and authorization in ASP.NET Core | `dotnet-web-and-data` |
| .NET Framework 4.x to current .NET, System.Web, WCF, packages.config | `dotnet-modernisation` |
| Reading counters, stacks, traces, gcdumps and dumps to find a cause (upstream only collects them), memory and GC behaviour, thread pool starvation | `dotnet-runtime-diagnosis` |
| EF Core migrations in production, ASP.NET Core middleware order and limits, hardening beyond auth | `dotnet-web-and-data` |
| a fresh-context review of a C# diff | the `dotnet-reviewer` agent |
| binary-log analysis of a failed or slow build | not covered; the upstream binlog skills need an MCP server that is not installed |

## How to use the bridge

1. Check whether the skill is installed.
   Upstream skills land in `.claude/skills/<install-name>/SKILL.md` (project scope) or the same path under the user's skills folder (user scope).
   - If present: load that `SKILL.md` and follow it.
   - If absent: tell the person this is a bridge and the skill is not installed, tell them to run `/pro-core:pro-dev install` (or `/pro-dotnet:install`), then stop.
     Never install it yourself.
2. Defer to the upstream skill for the work.
   Do not reimplement its steps here.
3. Where an upstream skill and the official Microsoft documentation disagree, the documentation wins.
4. Several upstream skills carry their own scripts and `references/` folders.
   Read a script before running it and ask the person first.
   Nothing in this bridge authorizes running third-party code.

## What is left out

`csharp-expert` is a router that tells the person to install more plugins, so it would nag.
Blazor, MAUI and WinForms skills and the binlog skills are out of scope.
The test framework migration skills (xUnit, NUnit, MSTest, VSTest) are a separate decision.

## Keeping the skills installed and current

Use the `/pro-core:pro-dev` command (in pro-core):

- `/pro-core:pro-dev check` - report which install names are present and where.
- `/pro-core:pro-dev install` - ask about each row and install the ones the person wants.
- `/pro-core:pro-dev update` - re-run the install. The pinned commits live in pro-core's engine registry, so they move only in a reviewed pro-core release and a new upstream revision is read first.

---

_Bridge to [dotnet/skills](https://github.com/dotnet/skills) (MIT, Copyright (c) .NET Foundation and Contributors). No upstream content is vendored here; this file is an original pointer and router. Install and license terms are governed by the upstream repo._
