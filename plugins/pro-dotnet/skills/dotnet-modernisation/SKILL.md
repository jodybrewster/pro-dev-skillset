---
name: dotnet-modernisation
description: Use when moving a .NET Framework application to modern .NET or reviewing a C# pull request as a whole - "port to .NET", "migrate from .NET Framework", "System.Web", "WCF to CoreWCF or gRPC", "web.config to appsettings", "strangler", "YARP", "upgrade assistant", "API Port", "C# code review checklist", "review this C# PR". Version-to-version upgrades (8 to 9, 9 to 10, 10 to 11), nullable migration and AOT go to the bridged upstream skills migrate-dotnet8-to-dotnet9, migrate-dotnet9-to-dotnet10, migrate-dotnet10-to-dotnet11, migrate-nullable-references and dotnet-aot-compat. Not for a single async bug (dotnet-async-and-hosting), auth or logging design (dotnet-web-and-data) or a whole-estate portfolio plan (enterprise-architecture).
---

# .NET modernisation and C# review

## Overview

Two jobs share this skill because both end in a verdict on a codebase: how to move a .NET Framework application to modern .NET with the business still running or how to review a C# change so the usual faults are caught in one pass.
Neither starts with a rewrite.

## When to use

- A .NET Framework 4.x application, library or WCF service has to move to modern .NET.
- Someone asks what blocks a port and how large it is.
- A C# pull request needs a structured review across async, DI, nullability, disposal, exceptions, logging and security.

## When to stay quiet

- The code already targets modern .NET and the ask is 8 to 9, 9 to 10 or 10 to 11: use the bridged `migrate-dotnet8-to-dotnet9`, `migrate-dotnet9-to-dotnet10` or `migrate-dotnet10-to-dotnet11` when installed.
- The ask is to enable nullable reference types or AOT: use the bridged `migrate-nullable-references` or `dotnet-aot-compat`.
- The question is which systems in an estate to modernise first: use `/pro-architecture:enterprise`.
- A one-line "does this API exist in .NET 8" question needs an answer and no process.

## Evidence collection

Read the solution before judging it.
List the projects with their target framework and project style (old-style `csproj` or SDK-style).
Search for `System.Web`, `HttpContext.Current`, `Global.asax`, `web.config`, `ServiceContract`, `Remoting`, `AppDomain`, `Thread.Abort`, COM interop, `Registry` and Windows-only APIs.
List NuGet packages and `packages.config` entries and note any with no modern target.
Note the hosting (IIS, a Windows service, an Azure cloud service), the test coverage and the deploy path.
Ask at most four questions: what must keep running during the move, who calls the WCF endpoints, what the target host is and who owns the tests.

## Decision criteria

Tools and size first, then path.

| Question | Guidance | Depth |
| --- | --- | --- |
| What blocks the port | Run the assessment tool the current documentation names and read its report; confirm by grep | [framework-to-modern.md](framework-to-modern.md) |
| In place or incremental | Small and low in `System.Web` use can go in place; a large app that must stay live goes side by side | [framework-to-modern.md](framework-to-modern.md) |
| WCF | CoreWCF to keep SOAP clients, gRPC or HTTP APIs when you control the clients | [framework-to-modern.md](framework-to-modern.md) |
| Config | `web.config` appSettings to `IConfiguration` and `IOptions<T>` | [framework-to-modern.md](framework-to-modern.md) |
| Review of a change | Walk the checklist in order | [csharp-review-checklist.md](csharp-review-checklist.md) |

Upgrade Assistant: as documented on 2026-12-28 the page states that .NET Upgrade Assistant is officially deprecated and points to the GitHub Copilot modernization agent.
Check current documentation before recommending a tool.
Say which one you used.

## Example: Larkspur billing portal

A fictional WebForms portal with a WCF service, 14 projects and `HttpContext.Current` in 6 class libraries.

1. Inventory: 3 projects are old-style, 2 use `packages.config`, 1 package has no modern build.
2. Shared libraries first: retarget the class libraries that hold business logic to `netstandard2.0` or multi-target, behind the System.Web adapters where they touch the request.
3. Add a modern host in front: a new ASP.NET Core app with YARP forwards unmigrated routes to the old app.
4. Move one route family at a time, behind the proxy, with the same contract tests against old and new.
5. Replace the WCF service with CoreWCF for the three partner clients that cannot change and with gRPC for the internal callers.
6. Retire the old app when the proxy forwards nothing.

Verify at each step: the contract tests pass against both, traffic share is recorded and a rollback is a proxy route change.

## Difficult case

A library uses `HttpContext.Current` in 200 places and the team will not touch it.
Use the System.Web adapters so the library runs on both hosts.
Plan the removal as a later debt item with an owner.
The cost of "keep it" is that the adapters and the old pipeline stay on the support path.
Say this plainly and do not promise the adapters are free.

## Failure modes

- A big-bang rewrite with no running old system to compare to.
- Porting before there are tests that pin the current behaviour.
- Keeping `Task.Run` and `.Result` habits that worked under the old context and now starve the pool.
- Moving the code and leaving `web.config` style configuration in custom helpers.
- Treating the assessment tool's report as the plan.
- Calling a package "compatible" because it restores and not because it runs.

## Verification

- A written inventory of blockers with a count and an owner each.
- Contract or characterisation tests run against old and new.
- The new host runs under the target container or service with the production configuration shape.
- Rollback is stated per step.
- For review output: every finding has file, line, severity and a check.

## Output

For a port: an assessment, a chosen path with the option rejected, an ordered plan with rollback.
Unknowns.
For a review: the checklist result with findings and what was not reviewed.
Offer an independent pass by the `dotnet-reviewer` agent.
Sources are listed in [sources.md](sources.md).
