# Sources

Checked 2026-12-28.
Pages were fetched from learn.microsoft.com and summarised in the author's own words.
Check current documentation before quoting a default or an API name.

- Policy-based authorization in ASP.NET Core: https://learn.microsoft.com/en-us/aspnet/core/security/authorization/policies
  Used for policy registration and requirements.
- Resource-based authorization: https://learn.microsoft.com/en-us/aspnet/core/security/authorization/resourcebased
  Used for `IAuthorizationService` with a loaded resource.
- Simple authorization: https://learn.microsoft.com/en-us/aspnet/core/security/authorization/simple
  Used for the `[Authorize]` attribute.
- Configure protected web API apps (Microsoft identity platform): https://learn.microsoft.com/en-us/entra/identity-platform/scenario-protected-web-api-app-configuration
  Used for the recommendation of Microsoft.Identity.Web for ASP.NET Core web APIs.
- Build resilient HTTP apps: https://learn.microsoft.com/en-us/dotnet/core/resilience/http-resilience
  Used for the standard resilience handler, removing handlers and disabling retries for unsafe methods.
- IHttpClientFactory: https://learn.microsoft.com/en-us/dotnet/core/extensions/httpclient-factory
  Used for typed clients and handler recycling.
- Logging in .NET: https://learn.microsoft.com/en-us/dotnet/core/extensions/logging
  Used for message templates and scopes.
- .NET observability with OpenTelemetry: https://learn.microsoft.com/en-us/dotnet/core/diagnostics/observability-with-otel
  Used for traces, metrics and the OpenTelemetry approaches.
- Enable Azure Monitor OpenTelemetry: https://learn.microsoft.com/en-us/azure/azure-monitor/app/opentelemetry-enable
  Used for the Azure Monitor distro route to Application Insights.
- ADO.NET data access overview: https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-overview
  Used for the ADO.NET position.
- Handle errors in ASP.NET Core APIs: https://learn.microsoft.com/en-us/aspnet/core/web-api/handle-errors
  Used for problem details and the exception handler.
- OpenAPI in ASP.NET Core: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/overview
  Used for the API description context only.

- ASP.NET Core middleware: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/
  Used for the middleware order and the rate limiter and output cache placement.
- ASP.NET Core best practices: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/best-practices
  Used for the request-path performance guidance.
- Rate limiting middleware: https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit
  Used for the limiter algorithms and partitioning.
- Output caching middleware: https://learn.microsoft.com/en-us/aspnet/core/performance/caching/output
  Used for output cache versus response caching.
- Applying migrations (EF Core): https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying
  Used for bundles, idempotent scripts, the EF Core 9 migration lock and has-pending-model-changes.
- Managing migrations (EF Core): https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/managing
  Used for reviewing scaffolded migrations and renames.
- Data Protection introduction: https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/introduction
  Used for the key ring and shared storage across instances.

Not fetched, written from general practice and to be checked against current documentation: Kestrel option defaults, SSRF controls, antiforgery and cookie guidance, expand and contract and online index options per provider.

Dapper and Asp.Versioning have no learn.microsoft.com page used here; their guidance is from general practice and should be checked against each project's own documentation.
