# Hosted services and queue consumers

Depth for [SKILL.md](SKILL.md).
Hosting facts are as documented on 2026-12-28 in the pages listed in [sources.md](sources.md).

## Pick the base

- `BackgroundService` for a loop that runs for the life of the host: override `ExecuteAsync(CancellationToken stoppingToken)`.
- `IHostedService` for work with a clear start and stop, such as starting and stopping a Service Bus processor.
- `IHostedLifecycleService` when you need ordered hooks around start and stop.
- A plain timer loop with `PeriodicTimer` inside `ExecuteAsync` beats `System.Threading.Timer` because it awaits and honours the token.

## Lifetime and shutdown

- The host calls `StopAsync` on shutdown and waits up to the shutdown timeout.
  The documented default is 30 seconds.
  It is configurable on the host.
  Check current documentation for the setting name in your host type.
- `ExecuteAsync` must end soon after `stoppingToken` fires.
  Pass the token to every await in the loop.
- If you override `StartAsync` or `StopAsync`, call and await the base method.
- If the process dies, `StopAsync` may never run, so shutdown is never a place for the only copy of work in flight.
- Since .NET 10 the whole of `ExecuteAsync` runs on a background task, so no part of it blocks other services from starting.
  On .NET 9 and earlier it runs until its first await returns control and the code before the first real await blocks host start.
  On those versions keep start-up work short or move it into `StartAsync` with its own limit.
  `StartAsync` still runs its synchronous part during start-up on every version.
- An unhandled exception in `ExecuteAsync` stops the host by default in current .NET.
  Decide per service: catch, log and continue for a poll loop with a delay and backoff, or let it fail so the orchestrator restarts the process.
  Never catch and spin with no delay.

## Scoped services inside a singleton

A hosted service is a singleton.
It cannot take a `DbContext` or any scoped service in its constructor.
Inject `IServiceScopeFactory`, open a scope per unit of work and resolve there.
Details in [di-lifetimes.md](di-lifetimes.md).

## In-process queues

A `Channel<T>` or a queue behind a hosted service fits work that can be lost on a crash, such as cache warm-up or a notification that is also stored elsewhere.
See the channel rules in [async-and-cancellation.md](async-and-cancellation.md).
Work that must not be lost goes to a durable broker with the outbox pattern at the producer.

## Azure Service Bus consumers

Settings that decide correctness:

- `ReceiveMode.PeekLock` with `AutoCompleteMessages = false` when the handler must control settlement.
  With auto-complete on, the processor completes after the handler returns without an exception, which is also fine if the handler is idempotent and commits before it returns.
  Pick one and state it.
- The lock has a duration set on the queue or subscription.
  The default documented on 2026-12-28 is one minute.
  A handler that can run longer needs automatic lock renewal (`MaxAutoLockRenewalDuration`) or less work per message.
  A lost lock surfaces as `MessageLockLostException` and the message is redelivered while your first run may still be going.
- `MaxConcurrentCalls` is parallel handlers per processor.
  Size it to what the database and downstream services take.
- `MaxDeliveryCount` on the entity moves a message to the dead-letter queue after that many deliveries.
  A message abandoned or whose lock expires counts as a delivery.

## Idempotent handling

Delivery is at least once.
The lock is volatile and can be lost on a service update, so even a clean handler can see a message again.
A handler is correct only if running it twice gives the result of running it once.

1. Pick the key: the `MessageId` set by the sender from a business id, or a natural key such as order id plus event name.
   If the sender does not set a stable `MessageId`, fix the sender.
2. Record the key in the same transaction as the effect, with a unique constraint.
3. On a duplicate key, skip the effect and complete the message.
4. For an effect outside your database, send the key to the callee.
5. Complete after the commit, never before.

A duplicate check that reads and then writes in separate steps is a race.
Use the insert and catch the unique violation.

## Poison messages and dead letters

- Let exceptions that mean "try again" escape: the processor abandons and the delivery count rises.
- For a message that can never succeed (bad JSON, a missing order) call `DeadLetterMessageAsync` with a reason and a description.
  Waiting for the delivery count wastes ten deliveries and hides the cause.
- Someone owns the dead-letter queue: an alert on its depth, a runbook to inspect, fix and resubmit.
  A dead-letter queue with no owner is a silent data loss.
- Log the message id, delivery count and reason on every failure.
  Never log the body if it holds personal data.

## Stop the processor cleanly

In `StopAsync` call `StopProcessingAsync` so in-flight handlers finish or are cancelled through their token, then dispose the processor and client.
A processor started in a constructor and never stopped, drops handlers mid-flight on shutdown.

## Checks

- One test per handler: same message twice, one effect.
- One test per handler: token cancelled mid-run, message not completed.
- A start-stop test of the host with a message in flight finishes inside the shutdown timeout.
