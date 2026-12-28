# Authentication and authorization

Depth for [SKILL.md](SKILL.md).
Facts are from the pages in [sources.md](sources.md), checked 2026-12-28.

## Authentication

Authentication answers who is calling.
For a web API that takes bearer tokens:

- Plain JWT bearer: `AddAuthentication().AddJwtBearer(...)` with the authority, the audience and validation of issuer, audience, lifetime and signing key all on.
  Never turn off a validation flag to make a test pass.
- Microsoft Entra ID: Microsoft recommends the `Microsoft.Identity.Web` package for a web API on ASP.NET Core.
  It wires the JWT bearer handler to the identity platform and MSAL.
  Register with `AddMicrosoftIdentityWebApi(configuration.GetSection("AzureAd"))`.
- Put the tenant id, client id and audience in configuration, not in code.
  Secrets and certificates come from a secret store or managed identity, never from the repository.
- Order matters: `UseAuthentication()` then `UseAuthorization()`, after routing and before the endpoints.
- A service that calls another API on behalf of a user needs the on-behalf-of flow.
  A service calling as itself needs client credentials or a managed identity.
  Name which one is used.

## Authorization

Authorization answers what the caller may do.
Use three layers.
Check that all three exist.

1. Policy: a named rule for a class of caller, such as scope `orders.read` or role `Support`.
   Register with `AddAuthorizationBuilder().AddPolicy(...)` and apply with `RequireAuthorization("name")` or `[Authorize(Policy = "name")]`.
   Make the default policy require an authenticated user and use a fallback policy so a forgotten attribute does not open an endpoint.
2. Resource-based check: a rule that needs the loaded object, such as "the caller owns this order".
   Call `IAuthorizationService.AuthorizeAsync(user, resource, requirement)` after loading, with an `AuthorizationHandler<TRequirement, TResource>`.
   An attribute cannot do this because the object is not loaded when the attribute runs.
3. Data filter: tenant and ownership applied in the query so the wrong rows are never loaded.

Scopes protect delegated calls.
App roles protect calls made by an application.
A token with neither must not reach the code.

## Tenant isolation in a multi-tenant API

- The tenant id comes from the validated token claim, resolved once in a small service such as `ICurrentTenant`.
  Never from the route, body or a header that the client controls.
- Every query on tenant data filters by it.
  With EF Core a global query filter helps.
  It must be tested because `IgnoreQueryFilters` bypasses it.
  With Dapper every statement carries the tenant predicate as a parameter.
- Keys that include a tenant: cache keys, file paths, queue message properties and log scopes.
  The fixture's `tenantCache.ts:18` shows a cache keyed by product only; the same fault in C# is a `MemoryCache` key with no tenant.
- Cross-tenant admin features get their own policy and an audit log entry.
- Tests create two tenants and try every read and write across the boundary.

## Common faults

- `[AllowAnonymous]` on a controller added "for now".
- Policy checks the role but a `GET /orders/{id}` loads by id alone, which lets any user read any order (insecure direct object reference).
- Authorization in the UI only.
- Reading claims by string literal in many places; wrap them in one typed accessor.
- Returning 404 versus 403: pick one for cross-tenant ids and stay consistent.
  404 leaks less.
- Logging the token or the full claims set.

## Checks

- An integration test per endpoint class: no token gives 401, wrong scope gives 403, other tenant gives 404 or 403.
- A test that lists all endpoints and fails when one has no authorization metadata and is not on an explicit anonymous list.
- Hand deeper threat analysis to `/pro-security:threat-model` and a diff review to `security-architect`.
