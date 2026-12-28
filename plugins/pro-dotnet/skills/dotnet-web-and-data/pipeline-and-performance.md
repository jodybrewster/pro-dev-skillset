# Pipeline order and request performance

Depth for [SKILL.md](SKILL.md).
Endpoint structure, routing and OpenAPI belong to the bridged `dotnet-webapi`.
A live latency problem with no known cause starts in [dotnet-runtime-diagnosis](../dotnet-runtime-diagnosis/SKILL.md).

## Middleware order is behaviour

The documented order for a typical app, outermost first:

1. Exception handler, then HSTS in non-development.
2. HTTPS redirection and static files.
3. Routing.
4. CORS (after routing, before auth).
5. Authentication, then authorization.
6. Rate limiter, output cache and response caching where used.
7. Endpoints.

Forwarded headers (when behind a proxy) go first, before anything that reads scheme or client IP.
Response compression goes before anything that writes a body it should compress.
Three order faults recur:

- Exception handler registered after the middleware that throws, so errors escape as raw 500s.
- `UseAuthorization` before `UseAuthentication` or CORS after auth, so preflights get 401.
- A rate limiter or output cache placed before routing, so its endpoint metadata is not available and policies silently do not apply.

Check the page for the middleware order of your target version; the list above is the stable shape.

## Where a request spends time

| Question | Check |
| --- | --- |
| Is the pipeline cheap | A trace shows middleware frames; custom middleware that reads the body, serialises logs or takes a lock is the usual cost. |
| Is a body read twice | `EnableBuffering` copies the body to memory or disk; use it only where needed and cap size. |
| Is a response buffered | Returning a materialised list holds it all in memory; stream with `IAsyncEnumerable<T>` or `Results.Stream` for large sets. |
| Is JSON the cost | Use `System.Text.Json` with source generation on hot DTOs and avoid serialising EF entities. |
| Is `HttpContext` used off the request | It is not thread-safe and is invalid after the request ends; copy what a background task needs. |
| Is a singleton holding request data | Captive scoped data produces cross-request leaks, a correctness bug before a speed one. |

## Caching and limiting

- Output caching stores whole responses under a policy and vary rules; it is not response caching headers.
  Never cache an authenticated response without a vary rule on identity.
- A rate limiter (fixed window, sliding window, token bucket or concurrency) protects the app from itself.
  Partition by user or key, not only by IP behind a proxy.
  Decide the rejected response and `Retry-After` once.
- Concurrency limiters in front of a slow dependency keep the thread pool healthy under load.

## Kestrel and hosting limits

Set deliberately rather than leave to defaults: maximum request body size, request header and body timeouts, minimum data rate, maximum concurrent connections and keep-alive timeout.
Each one is a decision about slow clients and abuse.
Behind a proxy or ingress also check the proxy's own limits; the lower limit wins and the error shape differs.
Read the current Kestrel options page for the defaults of your version before quoting a number.

## Health, startup and shutdown

- Liveness answers "is the process stuck", readiness answers "can it take traffic".
  A readiness probe that calls the database makes a database blip remove every pod at once; decide it on purpose.
- Warm-up work belongs in a hosted service that completes before the readiness probe passes.
- Graceful shutdown: the host shutdown timeout must exceed the longest in-flight request and the pod's `terminationGracePeriodSeconds` must exceed the host shutdown timeout, or the kubelet kills the process mid-drain.

## Failure modes

- A global exception filter that returns 200 with an error body.
- Response compression of secrets alongside attacker-controlled input over HTTPS (BREACH style); check before compressing sensitive pages.
- A per-request `HttpClient`.
- Logging full request and response bodies on every call.
- Using `Task.Run` in a request to look asynchronous.

## Checks

1. Print the registered middleware order and compare it to the list above.
2. Call an endpoint with a preflight, no token and a bad token and read the status codes.
3. Hit a limited endpoint past its limit and read the response and header.
4. Stream a large response and check memory stays flat.
5. Stop the pod mid-request and confirm the request finishes inside the grace period.
