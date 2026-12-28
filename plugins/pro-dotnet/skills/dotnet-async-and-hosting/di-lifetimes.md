# DI lifetimes

Depth for [SKILL.md](SKILL.md).
Rules are from the dependency injection guidelines in [sources.md](sources.md).

## The three lifetimes

- Transient: a new instance per request to the container.
- Scoped: one instance per scope.
  In ASP.NET Core a scope is one HTTP request.
- Singleton: one instance for the container.

A service may depend on services of the same or a longer lifetime.
It must not depend on a shorter one.

## Captive dependencies

A singleton that takes a scoped service in its constructor keeps one instance of it for the life of the app.
Typical damage: a `DbContext` shared across requests, which is not thread safe and caches stale entities, or a per-request user object that serves the first caller to every later caller.

Find them:

1. List every `AddSingleton` and every `AddHostedService`.
2. For each, read the constructor parameters and mark any that are registered scoped or that depend on one.
3. Check factories (`AddSingleton(sp => ...)`) that call `GetRequiredService` for a scoped type.
4. Check `IHttpContextAccessor` use inside singletons.

Fixes, in preference order:

- Make the dependent service scoped or transient if it holds no shared state.
- Inject `IServiceScopeFactory` and open a scope per unit of work.
- Inject `IDbContextFactory<T>` for EF Core where a short-lived context per operation is wanted in a singleton.
- Make the dependency a singleton only if it is thread safe and holds no request data.

```csharp
public sealed class ReportWorker(IServiceScopeFactory scopes) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await using var scope = scopes.CreateAsyncScope();
            var job = scope.ServiceProvider.GetRequiredService<ReportJob>();
            await job.RunAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }
}
```

`Task.Delay` throws when the token fires, which ends the loop on shutdown.
Wrap it if you want a quiet exit.

## Turn on validation

- `ValidateScopes` throws when a scoped service is resolved from the root provider or injected into a singleton.
  In ASP.NET Core it is on by default in the Development environment only.
  Turn it on in tests and in staging.
- `ValidateOnBuild` checks at build time that every registration can be constructed, so a missing registration fails at start-up and not on the first request.
  It has limits with open generics and factories; keep it as a start-up smoke test.

```csharp
builder.Host.UseDefaultServiceProvider(o =>
{
    o.ValidateScopes = true;
    o.ValidateOnBuild = true;
});
```

Check current documentation for the exact behaviour per host type.

## Other lifetime faults

- A transient `IDisposable` resolved from the root provider is held until the container is disposed.
  Resolve it from a scope.
- Do not register an `HttpClient` as a singleton by hand with a long lifetime.
  Use `IHttpClientFactory` as in [resilience-and-http.md](../dotnet-web-and-data/resilience-and-http.md).
- Service locator calls (`GetService` in business code) hide dependencies.
  Keep them in factories and scope boundaries.
- A scoped service resolved on a background thread after the request ended may be disposed.
  Pass data, not the service.
- Disposal: the container disposes what it created.
  Do not dispose an injected instance yourself.
  Do dispose what you create with `new`.
