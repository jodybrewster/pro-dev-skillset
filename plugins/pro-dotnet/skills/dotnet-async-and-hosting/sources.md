# Sources

Checked 2026-12-28.
Pages were fetched from learn.microsoft.com and summarised in the author's own words.
Check current documentation before quoting a default or an API name.

- .NET Generic Host and worker services: https://learn.microsoft.com/en-us/dotnet/core/extensions/workers
  Used for the `IHostedService` lifecycle and the note to call the base `StartAsync` and `StopAsync`.
- Background tasks with hosted services in ASP.NET Core: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/host/hosted-services
  Used for scoped services in a hosted service, queued background work and the shutdown timeout setting (30 seconds documented).
- Breaking change in .NET 10, BackgroundService runs all of ExecuteAsync as a Task: https://learn.microsoft.com/en-us/dotnet/core/compatibility/extensions/10.0/backgroundservice-executeasync-task
  Used for the .NET 10 start-up behaviour of `ExecuteAsync` against .NET 9 and earlier.
- Generic Host lifecycle events: https://learn.microsoft.com/en-us/dotnet/core/extensions/generic-host
  Used for `IHostedLifecycleService` ordering.
- Dependency injection guidelines: https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/guidelines
  Used for captive dependencies, scope validation and the sync-over-async deadlock warning.
- Dependency injection in ASP.NET Core: https://learn.microsoft.com/en-us/aspnet/core/fundamentals/dependency-injection
  Used for lifetimes and scope per request.
- Task-based asynchronous pattern: https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap
  Used for the cancellation and progress conventions.
- Service Bus message transfers, locks and settlement: https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-transfers-locks-settlement
  Used for PeekLock, the lock duration (one minute documented), lock loss, redelivery and the advice to dedupe on message id.
- Service Bus dead-letter queues: https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues
  Used for max delivery count and the `MaxDeliveryCountExceeded` reason.
- Send and receive messages with .NET: https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dotnet-get-started-with-queues
  Used for processor settings.

A page for cancellation in managed threads returned 404 on the date above and is not cited.
