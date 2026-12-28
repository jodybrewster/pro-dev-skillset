# Sources

Checked 2026-12-28.
Pages were fetched from learn.microsoft.com and summarised in the author's own words.
Check current documentation before quoting a tool name or a status.

- What is .NET Upgrade Assistant: https://learn.microsoft.com/en-us/dotnet/core/porting/upgrade-assistant-overview
  States that the tool is officially deprecated and points to the GitHub Copilot modernization chat agent.
- GitHub Copilot modernization for .NET: https://learn.microsoft.com/en-us/dotnet/core/porting/github-copilot-app-modernization/overview
  Used for the scenarios the agent offers (version upgrade and others) and the supported source frameworks.
- .NET porting overview: https://learn.microsoft.com/en-us/dotnet/core/porting/
  Used for the general route.
- Migrate from ASP.NET Framework to ASP.NET Core: https://learn.microsoft.com/en-us/aspnet/core/migration/fx-to-core/
  Used for the in-place and incremental decision guide and the statement that incremental is preferred for most production apps.
- Incremental migration overview: https://learn.microsoft.com/en-us/aspnet/core/migration/fx-to-core/inc/overview
  Used for the strangler fig description and System.Web debt.
- System.Web adapters: https://learn.microsoft.com/en-us/aspnet/core/migration/fx-to-core/inc/systemweb-adapters
  Used for sharing a library between ASP.NET Framework and ASP.NET Core.
- YARP overview: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/yarp/yarp-overview
  Used for the reverse proxy role.
- Get started with YARP: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/yarp/getting-started
  Used for the library and configuration shape.
- Options pattern in .NET: https://learn.microsoft.com/en-us/dotnet/core/extensions/options
  Used for `IOptions<T>` and validation on start.
- Windows Communication Foundation: https://learn.microsoft.com/en-us/dotnet/framework/wcf/
  Used for the WCF context.
- Migrate gRPC from WCF is covered at: https://learn.microsoft.com/en-us/aspnet/core/grpc/migration
  Used for the gRPC route.

CoreWCF has no learn.microsoft.com page used here; check its own repository documentation for supported features.
Three other candidate pages returned 404 on the date above and are not cited.
