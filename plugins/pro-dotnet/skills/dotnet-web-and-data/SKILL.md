---
name: dotnet-web-and-data
description: Use when building or reviewing the parts of an ASP.NET Core service that sit around the endpoints - "JWT bearer", "Entra ID", "Microsoft.Identity.Web", "authorization policy", "resource-based authorization", "tenant isolation", "IHttpClientFactory", "typed client", "Polly", "retry policy", "circuit breaker", "HTTP retry without double charging", "ILogger message template", "PII in logs", "OpenTelemetry", "Application Insights", "EF Core vs Dapper", "Dapper multi-mapping", "API versioning", "problem details", "EF Core migration in production", "middleware order", "rate limiter", "Data Protection keys". Not for EF query tuning (optimizing-ef-core-queries), controller or minimal API structure (dotnet-webapi), async and hosted services (dotnet-async-and-hosting), porting (dotnet-modernisation) or a full security threat model (security-architect).
---

# Web, resilience and data in ASP.NET Core

## Overview

This skill covers the gaps around a web API: who may call it, how it calls others, what it logs and how it reaches its data.
It finds the faults that pass review as "looks fine": a retry around a charge, a policy that checks the role but not the tenant, a log line with an email address.
Every finding cites a file and line.

## When to use

- An endpoint needs authentication, a policy or a per-resource check.
- A service calls another over HTTP and needs a timeout, retry or breaker.
- A log, trace or metric is added or reviewed.
- A choice between EF Core, Dapper and ADO.NET is open, or both are used together.
- An API gets a second version or an error contract.

## When to stay quiet

- Routing, DTO shape, OpenAPI and error middleware structure belong to the bridged `dotnet-webapi` when installed.
- Slow EF Core queries, N+1 and tracking belong to the bridged `optimizing-ef-core-queries` when installed.
- A live service that is slow, hot or growing with an unknown cause starts in [dotnet-runtime-diagnosis](../dotnet-runtime-diagnosis/SKILL.md).
- A threat model of the whole design belongs to `/pro-security:threat-model`.
- A cosmetic change or a single-line question needs none of this.

## Evidence collection

Read `Program.cs` first: the authentication scheme, the authorization policies, the middleware order, the `AddHttpClient` calls and the logging and telemetry setup.
Then read the endpoint or service under change and every outbound call it makes.
Look for the tenant or user claim and where it is read.
Ask at most four questions: which identity provider issues tokens, what a tenant is in this system, which downstream calls are safe to repeat and where telemetry is sent.

## Decision criteria

| Area | Decide | Depth |
| --- | --- | --- |
| Authentication | Scheme, validated issuer and audience, who validates | [authn-authz.md](authn-authz.md) |
| Authorization | Policy for the role, resource check for the object, tenant filter for the data | [authn-authz.md](authn-authz.md) |
| Outbound HTTP | Factory client, timeout per attempt and total, retry only if safe | [resilience-and-http.md](resilience-and-http.md) |
| Logs and telemetry | Templates, no personal data, traces and metrics | [logging-and-otel.md](logging-and-otel.md) |
| Data access | EF Core, Dapper or ADO.NET and how they share a transaction | [data-access.md](data-access.md) |
| Pipeline and request cost | Middleware order, caching, limits, health | [pipeline-and-performance.md](pipeline-and-performance.md) |
| Schema change | Migration method, expand and contract, rollback | [ef-core-migrations.md](ef-core-migrations.md) |
| Hardening | Secrets, Data Protection, CORS, input, SSRF | [hardening.md](hardening.md) |
| Contracts | Versioning scheme and one error shape | below |

API versioning and errors:

- Pick one scheme (URL segment, header or query) and keep it for the whole API.
  The `Asp.Versioning` packages add it for controllers and minimal APIs; check current documentation for the setup of your version.
- A breaking change gets a new version and the old one gets a stated end date.
- Return RFC 9457 problem details from one place: `AddProblemDetails` and an exception handler.
  Do not return stack traces or inner messages to callers.

## Example: PaymentService double charge

Fictional retailer Larkspur Supply has a `PaymentService` that loops three times around `ChargeAsync`.
The loop catches a timeout and tries again.
The 5 second token cancels the wait but the provider may have captured the charge.
The retry captures it again.

Fix:

1. Derive an idempotency key from the order id, for example `capture:{orderId}`.
  Send it on every attempt.
   The key lives as long as the intent, not the attempt.
2. Delete the hand-written loop.
   Register the provider client with `AddHttpClient<IPaymentProvider, PaymentProviderClient>()` and a resilience handler.
3. For the charge endpoint, disable retries on unsafe methods or keep them only because the key makes the call safe to repeat.
   The standard handler retries by default, so state the choice in the registration.
4. After a timeout, ask the provider for the charge by key before declaring failure.
5. Move the API key out of the call site into configuration with a secret store.
6. Publish `OrderPaid` through an outbox in the same transaction as `MarkPaidAsync`.

Verify with a test where the first call times out after the provider accepts.
Assert one charge.
The design-level version of this fix is in `/pro-architecture:technical`.

## Difficult case

A legacy provider SDK takes a `Stream` and a callback and offers no idempotency key.
A retry cannot be made safe at the client.
Options: do not retry, record the attempt in your own table before the call and reconcile from the provider's report, or put a gateway in front that owns the key.
Choose "do not retry, then reconcile" unless the provider documents a safe repeat.
Say that this leaves a window and name who reconciles.

## Failure modes

- A policy that checks the role and loads the object by id with no tenant filter.
- Trusting a tenant id from the request body or a header instead of the validated claim.
- A retry on `POST` with no key.
- A new `HttpClient` per call, or a singleton one that never sees DNS changes.
- A circuit breaker with no fallback or alert, so a tripped breaker is a silent outage.
- A log template built with string interpolation, which defeats structured logging and can leak values.
- Mixing EF Core and Dapper on separate connections inside one business transaction.
- Treating Application Insights as the only telemetry and tying the code to its SDK.

## Verification

- A request with a valid token for tenant A cannot read tenant B's object; the test is in the suite.
- A request without the required scope gets 403 and one without a token gets 401.
- A fault-injection test shows the retry count and that unsafe calls are not repeated without a key.
- A grep of log calls finds no interpolated strings and no email, token or card fields.
- The shared transaction test rolls back both the EF Core and the Dapper write.

## Output

Findings with file and line, severity, fix and verification, then unknowns.
Offer an independent pass by the `dotnet-reviewer` agent for large changes.
Hand authorization design concerns to `security-architect`.
Platform facts come from the pages in [sources.md](sources.md).
