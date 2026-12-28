# .NET Framework to modern .NET

Depth for [SKILL.md](SKILL.md).
Facts are from the pages in [sources.md](sources.md), checked 2026-12-28.
Tools change quickly, so check current documentation before naming one to a customer.

## Assess before choosing

1. List projects with target framework, project style, output type and hosting.
2. Run the assessment the current documentation recommends.
   As of 2026-12-28 the .NET Upgrade Assistant page says the tool is officially deprecated and points to the GitHub Copilot modernization agent in Visual Studio.
   The agent can run analysis and produce a plan.
   A report from either is evidence, not the plan.
3. Check API availability with the API analyzers and the compatibility analysis the current documentation names.
   Confirm each flagged call by search.
4. Grep for what tools miss: `System.Web`, `HttpContext.Current`, `Global.asax`, `Thread.Abort`, remoting, `AppDomain` creation, `BinaryFormatter`, COM, the registry, GDI and reflection on private framework types.
5. Check every NuGet package for a modern target or a replacement.
6. Count tests and note which pin behaviour.

Output an inventory table: blocker, count, where, option, owner.

## In place or incremental

The ASP.NET Core migration guidance for Framework apps describes both and says incremental migration is the preferred approach for most production applications.
Its quick guide:

- In place: small or medium app, few System.Web dependencies, a window where it can be down or frozen.
- Incremental (a strangler fig): large app, must stay in production, unknown or old dependencies, heavy System.Web use.

Pick incremental when in doubt.
Say what it costs: two hosts, two deploys, a proxy to run and shared session and auth to solve.

## System.Web

- Business logic should not know about `HttpContext`.
  Move request data to parameters or to an interface injected at the edge.
- For libraries you cannot clean yet, the System.Web adapters (`dotnet/systemweb-adapters`) let one library build against both ASP.NET Framework and ASP.NET Core.
  They also support sharing session and authentication state between the two apps during an incremental move.
- `HttpModule` and `HttpHandler` become middleware or endpoints.
  `Global.asax` events become `Program.cs` configuration and hosted services.
- Web Forms has no direct port.
  Rebuild screens in Razor Pages, MVC or Blazor, or keep them behind the proxy until replaced.

## Side by side with YARP

YARP is a reverse proxy library for .NET.
Put a new ASP.NET Core app in front, forward every route to the old app, then replace route groups one at a time.

- Config: clusters (destinations) and routes (match to cluster) in `appsettings.json`.
- Order: routes the new app owns are mapped first; a catch-all route forwards the rest.
- Keep cookies, auth and session working across both; this is the hard part and the adapters help.
- Measure per route which side served it.
- Rollback is removing the route.

## WCF

Server-side WCF is not part of modern .NET.
Options, by who the clients are:

- Clients you cannot change (partners with generated SOAP proxies): CoreWCF, which keeps the contract and most of the programming model.
  Check current documentation for supported bindings and features; some are missing.
- Clients you control: gRPC for service to service, or an HTTP API for browsers and mobile.
- Client side: `System.ServiceModel` client packages exist for modern .NET, so an app that only calls a WCF service can port without a server change.

Keep the old contract as a characterisation suite and run it against the new endpoint.

## Configuration

- `appSettings` and `connectionStrings` in `web.config` become `appsettings.json`, environment variables and a secret store.
- Replace static `ConfigurationManager.AppSettings["X"]` reads with `IOptions<T>` bound to a section.
  Use `IOptionsSnapshot` or `IOptionsMonitor` when values change at run time.
- Validate at start-up with `ValidateDataAnnotations().ValidateOnStart()` so a missing value fails the boot.
- `system.web` and `system.webServer` sections have no automatic equivalent.
  Map each to middleware or IIS settings by hand.

## Order of work

1. Put tests around current behaviour.
2. Convert projects to SDK-style and `PackageReference`, still on Framework.
3. Retarget libraries with no web dependency.
4. Handle System.Web users through the adapters or by cleanup.
5. Stand up the new host and proxy.
6. Move routes, then WCF, then the last pages.
7. Retire the old host.

Then hand the target version bump to the bridged `migrate-dotnet8-to-dotnet9` family and nullable work to `migrate-nullable-references` when installed.
