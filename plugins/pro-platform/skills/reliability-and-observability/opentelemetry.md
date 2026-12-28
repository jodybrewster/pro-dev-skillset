# OpenTelemetry

Check current OpenTelemetry documentation for the SDK, the semantic convention version and signal stability (see [sources.md](sources.md), fetched 2026-12-28).

## The three signals

- Traces show the path of one request through services and the time each step took.
- Metrics show aggregate behaviour over time and are cheap to alert on.
- Logs show discrete events with detail.
Link them: put the trace id and span id on log records so a log line leads to its trace.
Take SLIs from metrics, not from sampled traces.

## Instrumentation plan

1. Start with automatic instrumentation for the framework, HTTP client and database client.
2. Add manual spans only around business steps a reader would name, such as "reserve stock".
3. Set the resource attributes on every service: `service.name`, `service.version`, `deployment.environment.name` or the name current conventions use.
4. Send OTLP to a collector the team runs.
   The collector holds the exporter credentials and the sampling and redaction rules, so applications stay simple.
5. Keep the vendor choice in the collector config, not in application code.

## Context propagation

- Context carries the trace id across process boundaries.
  The default format is W3C Trace Context, carried in the `traceparent` header.
- HTTP and gRPC clients and servers inject and extract it automatically once instrumented.
- Queues and event buses need work.
  The producer injects context into message headers or attributes.
  The consumer extracts it and starts its span as a child, or as a link when one message fans out or a batch is consumed.
- Scheduled jobs and retried deliveries start new traces.
  Add a link to the originating span if it is known.
- Verify with one real request: a single trace id should appear in the web service, the broker message headers and the worker.
- Third-party services that drop the header end the trace.
  Record that as a known gap.

## Sampling

- Head sampling decides at the start of a trace.
  It is cheap and simple but cannot know whether the trace will fail or be slow.
- Tail sampling decides after the trace completes in a collector.
  It can keep every error and every slow trace and sample the rest.
  It needs all spans of a trace to reach the same collector instance and it costs memory.
- State the rule in words: keep all errors, keep traces slower than UNSET, sample UNSET percent of the rest.
  The thresholds and the ratio come from the person.
- Sampling traces never changes metrics.
  Compute metrics before sampling.
- Record the cost reasoning with the decision.

## Semantic conventions

- Use the standard attribute names for HTTP, database, messaging and cloud so tools and dashboards work without mapping.
- Check the current convention version before naming anything, since names have changed between versions.
- Custom attributes go under a company or service prefix and are documented.
- Span names are low-cardinality: the route template, not the URL with an id.

## Cardinality

- Every unique combination of label values on a metric creates a new time series that costs storage.
- Never use user id, request id, email, full URL or free text as a metric label.
  Put those in span attributes or logs.
- Bound each label: a fixed set of values or a documented maximum.
- Review the top series by count monthly.
  Drop or aggregate labels no panel or alert uses.
- Test a change by checking the series count before and after in a staging environment.
  Report the measured numbers and label anything extrapolated as an estimate.

## Redaction

- Strip secrets, tokens and personal data from attributes and logs at the collector and in the app.
- Do not record request bodies by default.
- Review the telemetry for a new feature as you would its API response.

## Review checklist

- Resource attributes set.
- OTLP to a collector and no vendor key in app code.
- Context injected and extracted on every queue hop.
- Trace and span ids on logs.
- A written sampling rule with its reason.
- No unbounded metric labels.
- Redaction in place.
