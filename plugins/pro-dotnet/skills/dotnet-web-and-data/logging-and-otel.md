# Logging and OpenTelemetry

Depth for [SKILL.md](SKILL.md).
Facts are from the logging, observability and Azure Monitor pages in [sources.md](sources.md), checked 2026-12-28.

## ILogger message templates

A template names its holes and the logger keeps them as properties.

```csharp
_logger.LogInformation("Captured payment for order {OrderId} in {ElapsedMs} ms", orderId, elapsed.TotalMilliseconds);
```

Rules:

- Never interpolate: `$"Order {orderId}"` builds a new string for every call, defeats grouping and puts raw values into the message.
- Use the same property name for the same thing everywhere (`OrderId`, not `orderId`, `order` and `id`).
- Guard expensive argument building with `IsEnabled` or use the `[LoggerMessage]` source generator, which is faster and checks templates at compile time.
- Pass the exception as the first argument: `LogError(ex, "...")`.
  Do not log `ex.Message` as a string and drop the stack.
- Levels: `Error` for a failed operation someone must look at, `Warning` for a handled oddity, `Information` for business events, `Debug` for development.
  A retry that succeeds is a `Warning` at most.
- Scopes (`BeginScope`) carry the correlation id and tenant id across a request.

## Personal data

Do not log personal data or secrets: email, name, phone, address, card number, access token, password, connection string, full request bodies.
Log an id that can be joined back to the record instead.

- Mask or drop at the source.
  A redaction filter at the sink is a second line, not the first.
- `ToString()` of a request object can include fields you did not intend.
  Log named properties.
- Exception messages from some libraries include inputs.
  Check them before they reach the log.
- Do not enable `EnableSensitiveDataLogging` on EF Core outside local development.
- Decisions about retention and what counts as personal data are the owner's; say "check the data protection policy" and do not state a legal conclusion.

## Traces and metrics with OpenTelemetry

OpenTelemetry is the open standard for traces, metrics and logs.
.NET emits them natively through `ActivitySource`, `Meter` and `ILogger`.
Register with the OpenTelemetry .NET packages:

```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(t => t.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddSource("Larkspur.Orders"))
    .WithMetrics(m => m.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddMeter("Larkspur.Orders"));
```

- Add your own `ActivitySource` spans around business steps and your own `Meter` counters for business events, such as payments captured.
- Propagate context across queues: put the trace context in message properties and start the consumer span from it.
- Keep metric tag values low in cardinality.
  An order id as a tag creates a series per order; it belongs on a span or a log.
- Sampling is a cost decision.
  Check current documentation and the owner's budget before choosing a rate.
- Never put personal data in span attributes.

## Application Insights

For new work use the Azure Monitor OpenTelemetry distro (`UseAzureMonitor`) rather than the classic Application Insights SDK.
The distro exports the same OpenTelemetry signals to Application Insights, so the code stays vendor neutral.
Check current documentation for the package name and the supported .NET versions before wiring it.
Keep the connection string in configuration or an environment variable.

## Faults to look for

- Console writes (`Console.Error.WriteLine`) in place of the logger, as in `OrderEventsConsumer.cs:25` of the fixture.
- `catch (Exception ex) { _logger.LogError(ex.Message); throw; }`, which logs twice and loses the stack.
- Logging inside a tight loop at `Information`.
- A health endpoint that logs every probe.
- No correlation id, so one request cannot be followed across services.
- Alerts on log text instead of on metrics.

## Checks

- A test or analyzer rejects interpolated log templates (CA2254 covers template misuse).
- A grep for `Email`, `Token`, `Password` and `Authorization` near log calls returns nothing.
- A trace of one request shows the incoming span, the outgoing HTTP spans and the database span as one tree.
