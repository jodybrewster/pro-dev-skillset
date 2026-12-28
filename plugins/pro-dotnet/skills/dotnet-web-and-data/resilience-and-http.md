# Resilience and HttpClient

Depth for [SKILL.md](SKILL.md).
Facts are from the HTTP resilience and `IHttpClientFactory` pages in [sources.md](sources.md), checked 2026-12-28.

## Create clients through the factory

- Use `IHttpClientFactory` with typed clients: `AddHttpClient<TClient>()`.
  The factory pools and recycles handlers, which avoids both socket exhaustion from `new HttpClient()` per call and stale DNS from one client held forever.
- Set `BaseAddress` and default headers in the registration.
- The typed client is transient.
  Do not capture it in a singleton; inject the factory or register the consumer with a matching lifetime.
- Secrets for downstream calls come from configuration, never from literals at the call site.
  The fixture passes a key string at `PaymentService.cs:26`.

## The standard resilience handler

`Microsoft.Extensions.Http.Resilience` adds `AddStandardResilienceHandler()` to an `IHttpClientBuilder`.
It stacks strategies built on Polly: a total request timeout, retry, circuit breaker and a per-attempt timeout, with defaults.
Check current documentation for the default values and do not quote them from memory.
Use `ConfigureHttpClientDefaults` to apply it to every client and `RemoveAllResilienceHandlers` to replace it on one.
A hedging handler exists for read paths that can tolerate duplicates.

Decide per client, in the registration:

| Setting | Question |
| --- | --- |
| Attempt timeout | How long may one try take before the answer is no longer useful |
| Total timeout | The whole call including retries; it must be shorter than the caller's own deadline |
| Retry | Which calls are safe to repeat |
| Breaker | When to stop calling and what the caller does instead |

Timeouts nest: the total must exceed attempts times attempt timeout plus delays, or the retries never get their turn.
The caller's token still wins over every policy.

## Retry only what is safe

- `GET`, `HEAD`, `PUT` and `DELETE` are meant to be idempotent by HTTP semantics, yet an implementation can break that.
  Read the provider's documentation.
- `POST` and `PATCH` are not idempotent unless the API accepts an idempotency key.
  The standard handler can be told to skip them with `options.Retry.DisableForUnsafeHttpMethods()` or `DisableFor(HttpMethod.Post, ...)`.
- A timeout is an unknown outcome.
  The server may have done the work.
  Retrying a non-idempotent call after a timeout is how a customer is charged twice.

Idempotency key rules:

1. Generate the key where the intent is born, from a business id such as `capture:{orderId}`.
   Never from a timestamp or a fresh GUID per attempt.
2. Persist it before the first call.
3. Send it on every attempt in the header the provider documents.
4. After an unknown outcome, query by key before any new action.
5. Store the result by key on your side if you are the provider.

```csharp
builder.Services.AddHttpClient<IPaymentProvider, PaymentProviderClient>(c =>
        c.BaseAddress = new Uri(builder.Configuration["Payments:BaseUrl"]!))
    .AddStandardResilienceHandler(o =>
    {
        // the capture call carries an idempotency key, so a repeat is safe
        o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(5);
        o.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(20);
    });
```

If the provider takes no key, add `o.Retry.DisableForUnsafeHttpMethods()` instead.

## Circuit breaker

A breaker stops calls to a failing dependency so the caller fails fast and the dependency can recover.
It needs three decisions: what counts as failure, what the caller returns while open.
Who is alerted when it opens.
A breaker without a fallback turns a slow outage into a fast one.
Log state changes as events and chart them.

## Other faults

- Retries stacked at three layers (client, service, gateway) multiply load.
  Pick one layer.
- A retry loop written by hand next to the handler.
- Catching `TaskCanceledException` and treating it as a failed call.
  It is an unknown outcome as above.
- No jitter on delays, so many callers retry together.
- Retrying on 4xx other than 408 and 429.
- Ignoring `Retry-After` on 429.

## Checks

- A fake handler returns timeout then success and the test asserts one effect on the provider.
- A test confirms `POST` without a key is not retried.
- A test opens the breaker and asserts the fallback runs.
