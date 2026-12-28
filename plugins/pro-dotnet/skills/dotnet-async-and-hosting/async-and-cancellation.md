# Async and cancellation

Depth for [SKILL.md](SKILL.md).
Facts about the Task-based pattern are from the pages in [sources.md](sources.md).

## Cancellation flows end to end

A token is a promise to the caller that work stops when asked.
Break the chain at one await and the promise is gone.

Rules:

- The token is the last parameter of every async method that does I/O or waits.
- A method that receives a token passes it to every call it makes that accepts one.
- Entry points take their token from the framework: `HttpContext.RequestAborted` or an action parameter in a web app, `stoppingToken` in a `BackgroundService`, `ProcessMessageEventArgs.CancellationToken` in a Service Bus handler.
- Never replace it with `CancellationToken.None` or `default` to silence a warning.
  A caller that really does not support cancellation says so in its signature.
- Loops check the token with `ThrowIfCancellationRequested()` between units of work that do no awaited I/O.
- Catch `OperationCanceledException` only to clean up or to tell cancellation from failure.
  Filter with `when (ct.IsCancellationRequested)` so a timeout from an inner source is still handled as a failure.

## Timeouts

A timeout is a token that fires.
Link it to the caller's token so either one cancels the work.

```csharp
using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
cts.CancelAfter(TimeSpan.FromSeconds(5));
await client.GetAsync(url, cts.Token);
```

A cancelled call is not a failed call.
The remote side may have finished the work.
Take a payment service that wraps `ChargeAsync` in a retry loop: the 5 second token cancels the wait and the loop retries.
The provider may have charged already.
Cancel the wait and then ask the provider by key what happened.
See [dotnet-web-and-data](../dotnet-web-and-data/resilience-and-http.md).

## Sync over async

`.Result`, `.Wait()` and `GetAwaiter().GetResult()` hold a thread while the task runs.
Two outcomes:

- A deadlock where a synchronization context exists, such as classic ASP.NET or a UI thread.
- Thread pool starvation under load, where many blocked threads wait on continuations that need a free thread.
  The pool injects threads slowly, so latency climbs and requests time out with no CPU use.

Fix by making the chain async upward.
Do not wrap async work in `Task.Run` inside a request to look asynchronous: it moves the work to another pool thread and still blocks the caller's.
Evidence of starvation: low CPU with high latency, a growing count of pool work items or stacks parked in `Wait` or `GetResult`.
Collect that with the runtime counters and a dump rather than guessing.
The bridged `dotnet-trace-collect` and `dump-collect` skills help when installed.

Allowed blocking: `Main` of a console tool that cannot be async, a static constructor you cannot change or an interface you do not own that is synchronous.
Mark each with a comment that states why.

## ConfigureAwait

- Library code, which may run under a context you do not know: `ConfigureAwait(false)` on every await.
- ASP.NET Core application code: no context is captured, so it is not needed.
  Do not add it to controllers and handlers for show.
- Code that must resume on a UI thread: leave it out.
- A shared library targeting both Framework and modern .NET: use it.

## ValueTask

Use `ValueTask<T>` only when a hot path completes synchronously most of the time and a measurement shows the allocation matters.
Rules for a `ValueTask` you receive: await it once, never await it twice, never use `.Result` on one that is not complete, never store it.
Everything else returns `Task`.

## Async streams

`IAsyncEnumerable<T>` fits a producer that yields over time or in pages.
Pass the token with `[EnumeratorCancellation]` on the parameter of the iterator method and `WithCancellation(ct)` at the call site.
Do not `ToListAsync()` a stream you meant to stream.
In an API action, returning the stream lets the framework write items as they arrive.

## Channels

`System.Threading.Channels` is the in-process queue between a producer and consumers.

- Use a bounded channel with a policy (`Wait` to push back on producers or a drop mode with a stated reason).
  An unbounded channel is a memory leak with a delay.
- The consumer reads with `await foreach (var item in reader.ReadAllAsync(ct))`.
- The producer calls `Complete()` when done so consumers end.
- A channel in memory loses its items on a crash.
  Anything that must survive goes to a durable queue.
  See [hosted-services.md](hosted-services.md).

## Other checks

- `async void` only for event handlers.
  An exception there crashes the process.
- An async method that never awaits returns `Task.CompletedTask` and drops the state machine.
- Fire and forget needs an owner: a hosted service, a channel or an explicit `try` with logging.
  A bare `_ = DoAsync()` loses its exception.
- `Task.WhenAll` surfaces the first exception on await.
  Inspect the tasks if you need all of them.
- Do not hold a lock across an await.
  `lock` does not compile with one; `SemaphoreSlim.WaitAsync` does, so release it in `finally`.
