# C# review checklist

Depth for [SKILL.md](SKILL.md).
Use it on a diff, one section at a time.
Stop at a section when the change does not touch it.
Every finding gets file, line, severity, the fix and a check.

## 1. Correctness and exceptions

- Does the change do what its description says, including the empty, null and boundary inputs?
- Are exceptions caught narrowly?
  `catch (Exception)` needs a reason.
  `throw ex;` loses the stack; use `throw;`.
- Are errors turned into one contract at the edge (problem details) and not leaked?
- Is a `finally` or `using` used for cleanup instead of the happy path only?

## 2. Async and cancellation

- Does the token reach every I/O call?
- Any `.Result`, `.Wait()`, `GetResult()` or `async void`?
- Library code: `ConfigureAwait(false)`?
- Fire and forget has an owner?
- Details: [async-and-cancellation.md](../dotnet-async-and-hosting/async-and-cancellation.md).

## 3. DI and lifetimes

- Does any singleton or hosted service take a scoped service?
- New registrations in the right lifetime?
- No service locator in business code?
- Details: [di-lifetimes.md](../dotnet-async-and-hosting/di-lifetimes.md).

## 4. Disposal

- Every `IDisposable` and `IAsyncDisposable` created with `new` is in a `using` or owned by something that disposes it.
- Not disposing what DI injected.
- Event subscriptions removed, timers disposed, `CancellationTokenSource` disposed.
- `HttpClient` comes from the factory.

## 5. Nullability

- Nullable context enabled in the project?
- No new `!` (null-forgiving) without a comment that states why it is safe.
- No `#nullable disable` added.
- Public APIs state nullability honestly.
- Warnings are not suppressed with pragmas.
  Hand a whole-project migration to the bridged `migrate-nullable-references`.

## 6. Data and queries

- Parameterised SQL.
  No string-built queries.
- Tenant and ownership filters present.
- `SaveChanges` not in a loop.
- Query shape and N+1 go to the bridged `optimizing-ef-core-queries`.
- Details: [data-access.md](../dotnet-web-and-data/data-access.md).

## 7. Outbound calls and retries

- Timeout set.
- Retry only on idempotent calls or with a key.
- No hand-written retry loop beside a resilience handler.
- Details: [resilience-and-http.md](../dotnet-web-and-data/resilience-and-http.md).

## 8. Logging

- Message templates, no interpolation.
- No personal data, tokens or secrets in logs.
- Exception passed to the logger, not its message.
- Details: [logging-and-otel.md](../dotnet-web-and-data/logging-and-otel.md).

## 9. Security

- Authorization on every new endpoint, policy plus resource check where an object is loaded.
- Tenant id from the token.
- No secrets in code, config files or tests.
- Input validated at the edge.
- Deserialization of untrusted data uses a safe serializer with a known type, never `BinaryFormatter`.
- Deeper review goes to `security-architect`.

## 10. Tests

- A test that fails without the change.
- Async tests await and take a token.
- Time and randomness injected.
- No sleeps used to wait for a task.

## Severity

- Blocker: data loss, double side effect, cross-tenant read, secret exposed, deadlock path.
- Major: wrong under load or on failure, missing token, missing authorization on a non-sensitive endpoint.
- Minor: style, naming and structure with no behaviour effect.
  Style belongs to the formatter and analyzers.

## What to leave out

- Preferences the analyzers already enforce.
- Rewrites of working code the diff did not touch.
- Findings with no evidence line.
