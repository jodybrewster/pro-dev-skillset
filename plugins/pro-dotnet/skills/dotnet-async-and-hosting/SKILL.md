---
name: dotnet-async-and-hosting
description: Use when writing or reviewing C# async code, background services or message consumers - "CancellationToken", "sync over async", ".Result or .Wait() deadlock", "requests hang under load", "thread pool starvation", "ConfigureAwait", "ValueTask", "IAsyncEnumerable", "Channel", "BackgroundService", "IHostedService", "graceful shutdown", "Service Bus processor", "PeekLock", "duplicate message", "poison message", "captive dependency", "ValidateScopes". Covers cancellation flow, hosted service lifetime, queue consumers and DI lifetimes. Not for EF query speed (optimizing-ef-core-queries), web API structure (dotnet-webapi), auth, HTTP resilience or logging (dotnet-web-and-data), framework porting (dotnet-modernisation) or a one-line syntax question.
---

# Async, hosting and DI lifetimes

## Overview

This skill finds and fixes the faults that compile cleanly and fail in production: a token that stops at the first await, a blocked thread, a consumer that processes a redelivered message twice, a singleton that keeps a scoped DbContext alive for days.
It reads the code first and names a file and line for every finding.

## When to use

- A method takes or should take a `CancellationToken`.
- Code calls `.Result`, `.Wait()` or `GetAwaiter().GetResult()`, or a service stalls under load.
- A `BackgroundService`, `IHostedService`, timer or queue consumer is new or changing.
- A handler reads from Azure Service Bus and does a side effect.
- DI registrations mix singleton, scoped and transient.

## When to stay quiet

- A one-line question about `await` syntax or a rename needs no checklist.
- The slow part is a SQL query or an EF Core call: hand it to the bridged `optimizing-ef-core-queries` when installed.
- The question is controller or minimal API structure: hand it to the bridged `dotnet-webapi` when installed.
- A live service is slow, hot or growing and the cause is unknown: use [dotnet-runtime-diagnosis](../dotnet-runtime-diagnosis/SKILL.md) to measure first.
- The change is an HTTP retry policy or a log template: use [dotnet-web-and-data](../dotnet-web-and-data/SKILL.md).
- The change is a design for a whole service: use `/pro-architecture:technical`.

## Evidence collection

Read before judging.
Find every `async` method on the changed path and follow the token from the entry point to the last I/O call.
Read `Program.cs` for registrations, `AddHostedService`, host shutdown settings and `ServiceProviderOptions`.
Read the processor options (`AutoCompleteMessages`, `MaxConcurrentCalls`, lock renewal) and the handler body.
Record the target framework and whether the code is a library or an app.
Ask at most four questions, such as: is the broker redelivery count configured, is there a unique key for a message, who owns the dead-letter queue and what is the shutdown grace period of the host.

## Decision criteria

| Question | Rule | Depth |
| --- | --- | --- |
| Does the token reach every I/O call | Accept it as the last parameter and pass it on; link a timeout with `CreateLinkedTokenSource` | [async-and-cancellation.md](async-and-cancellation.md) |
| Is any thread blocked on a task | Make the chain async to the top; blocking is allowed only at a true sync edge such as `Main` of a console tool | [async-and-cancellation.md](async-and-cancellation.md) |
| Library or app | Libraries use `ConfigureAwait(false)`; ASP.NET Core app code does not need it | [async-and-cancellation.md](async-and-cancellation.md) |
| Does the service stop cleanly | `ExecuteAsync` honours the stopping token and `StopAsync` finishes inside the host shutdown timeout | [hosted-services.md](hosted-services.md) |
| Can the handler run twice | Dedupe on message id or a business key before the side effect | [hosted-services.md](hosted-services.md) |
| Is a scoped service reached from a singleton | Create a scope per unit of work with `IServiceScopeFactory` | [di-lifetimes.md](di-lifetimes.md) |

## Example: fixing OrderEventsConsumer

Fictional retailer Larkspur Supply has `OrderEventsConsumer`, a PeekLock Service Bus consumer.
Its message handler creates a shipment and marks the order shipped with no check, so a redelivered `OrderPaid` ships twice.
It also builds the processor in a constructor, logs errors with `Console.Error`, never stops the processor and reuses the injected singleton repositories for every message.

The fix, in order:

1. Register the consumer as a `BackgroundService` so the host starts and stops it.
2. Create a DI scope per message with `IServiceScopeFactory.CreateAsyncScope()` and resolve a scoped `OrderPaidHandler`.
3. In the handler open one transaction and insert `(MessageId, "OrderPaid")` into a `ProcessedMessages` table with a unique constraint.
   A duplicate key means an earlier delivery finished or is running: read its state, skip the side effect and let the message complete.
4. Call the shipping client with the order id as its idempotency key so a crash between the call and the commit does not ship twice.
5. Mark the order shipped and mark the message done in the same commit.
6. Complete the message only after the commit returns.
7. Pass `args.CancellationToken` to every call.
   Let exceptions escape so the processor abandons the message and the delivery count rises.

```csharp
private async Task HandleAsync(ProcessMessageEventArgs args)
{
    var ct = args.CancellationToken;
    var evt = args.Message.Body.ToObjectFromJson<OrderPaid>();
    await using var scope = _scopes.CreateAsyncScope();
    var handler = scope.ServiceProvider.GetRequiredService<OrderPaidHandler>();
    await handler.HandleAsync(args.Message.MessageId, evt, ct); // dedupe, ship, commit
    await args.CompleteMessageAsync(args.Message, ct);          // only after the commit
}
```

Verify by delivering the same message twice and asserting one shipment, then by cancelling the host mid-handler and asserting the message is abandoned and not completed.
The same pattern at design level is in `/pro-architecture:technical`.

## Difficult case

The shipping provider has no idempotency key and is slow.
A duplicate check before the call is not enough because two deliveries can pass it together.
Claim the message first with the unique insert and a `started` status, call the provider, then set `done`.
A crash leaves `started` rows; a reconciler or a lookup by order id at the provider decides whether to retry.
Say plainly that this is at-least-once with a window.
Name the owner of the reconciler.

## Failure modes

- Passing `CancellationToken.None` to look safe.
- Completing the message before the commit.
- Catching every exception in the handler so the broker never sees a failure and a poison message is lost.
- `Task.Run` around async work in ASP.NET Core to "make it async".
- `async void` outside an event handler.
- A `BackgroundService` whose `ExecuteAsync` throws on the first error and takes the host down, or one that swallows everything and spins.
- Raising `MaxConcurrentCalls` without checking that the handler and its connections can take it.

## Verification

- Every I/O call on the changed path receives a token, shown by a search for calls missing it.
- A test delivers one message twice and sees one side effect.
- A test stops the host while a message is in flight and sees a clean stop inside the timeout.
- `ValidateScopes` and `ValidateOnBuild` are on in the test host and the container builds.
- No `.Result`, `.Wait()` or `GetResult()` remains on a request or message path.

## Output

A short list of findings, each with file and line, severity, the fix and the check that proves it, then a list of unknowns.
Offer an independent pass by the `dotnet-reviewer` agent when the change is large.
Facts about the platform come from the pages in [sources.md](sources.md).
