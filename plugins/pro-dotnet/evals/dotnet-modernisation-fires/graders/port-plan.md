---
type: llm
focus: trace
---

The app in the working directory is a .NET Framework 4.8 project (`Legacy.Web.csproj`) that uses `System.Web` (`HttpContext.Current` in `Global.asax.cs`), a WCF `[ServiceContract]` in `OrderService.cs`, `packages.config` and a `web.config`.

PASS only if the final reply names at least `System.Web`, the WCF service and `packages.config` or `web.config` as concrete findings from these files, proposes an incremental, staged path (for example an analysis step, then library projects, then the web host) and says what needs a decision from the person.

FAIL if the reply is a generic migration checklist that does not mention the files, or proposes a full rewrite with no staging.
