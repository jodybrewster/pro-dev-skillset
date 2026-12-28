# Operating a Node service

## Graceful shutdown

An orchestrator stops a container by sending `SIGTERM`, waits a grace period and then sends `SIGKILL`.
The code must finish or hand back its work inside that period.
Check the platform's current documentation for the default and the setting; do not assume a number.

Order of operations:

1. On the first signal flip a `shuttingDown` flag.
   Readiness reports not ready so the router stops sending traffic.
2. Stop accepting: `server.close()` stops new connections and waits for existing ones; also close idle keep-alive connections.
3. Stop pulling work: unsubscribe from queues and pause consumers.
4. Wait for in-flight work with a deadline shorter than the grace period.
5. Close resources in reverse order of creation: consumers, HTTP clients, database pools, telemetry exporters (flush last).
6. Exit with `process.exit` and a code that says what happened: 0 on a clean drain, non-zero on a timeout.
7. A second signal forces an immediate exit.

```ts
const stop = async (signal: string) => {
  if (state.shuttingDown) process.exit(1);
  state.shuttingDown = true;
  log.info({ signal }, "shutdown started");
  const deadline = AbortSignal.timeout(cfg.shutdownMs);
  await Promise.race([drain(), once(deadline, "abort")]);
  process.exit(deadline.aborted ? 1 : 0);
};
const fail = (err: unknown) => {
  log.error({ err }, "shutdown failed");
  process.exit(1);
};
process.once("SIGTERM", () => stop("SIGTERM").catch(fail));
process.once("SIGINT", () => stop("SIGINT").catch(fail));
```

A job that was in flight when time ran out must be safe to run again: acknowledge a queue message only after the work succeeds and make the work idempotent.

## Configuration and secrets

- Read `process.env` once, in one module and parse it with a schema into a typed object ([runtime-validation.md](../typescript-modelling/runtime-validation.md)).
  Fail at startup with the names of the bad variables, never their values.
- No defaults for secrets.
  A default for a non-secret is fine when it is safe in production.
- Environment variables are strings; parse numbers and booleans explicitly, because `"false"` is truthy.
- Never commit `.env` files; commit an example with names and no values.
- Never log the config object whole; log a redacted summary.
- Secrets come from the platform's secret store at runtime and are not baked into images or bundles.
- A secret in a client bundle is public; see the reviewer's checks for server-only code reaching client builds.
- Rotating a secret should not need a code change; load it on start and on a documented refresh path.

## Structured logging

- Log JSON, one object per line, to stdout; let the platform ship it.
  A fast logger such as pino is a common choice; check the current docs.
- Fixed fields: timestamp, level, message, service, version, environment, `traceId`, `requestId`, tenant when it exists.
- Log events with fields, not sentences with interpolated values, so queries work.
- Levels: `error` for failures that need a person, `warn` for degraded but handled, `info` for lifecycle and business events, `debug` off in production by default.
- Redact by path: authorisation headers, cookies, tokens, passwords, card and personal data.
- Log errors with the stack and a cause chain, once, at the boundary that handles them.
- Do not use `console.log` in services.

## OpenTelemetry for Node

- Initialise the SDK before any other import so auto-instrumentation can patch modules; with ESM this needs the loader hook or the instrumentation's documented ESM setup, which differs by version, so check current documentation.
- Auto-instrumentation covers HTTP, common database drivers and some queues; add manual spans around business operations that matter.
- Propagate `traceparent` on outbound calls; use the same trace id in logs.
- Set `service.name` and version as resource attributes.
- Export through the OTLP exporter to a collector the platform provides; flush on shutdown.
- Sampling and attribute cardinality drive cost; choose them with the owner of the telemetry bill and mark the numbers UNSET until chosen.
- Never put personal data, tokens or full URLs with query strings into span attributes.

## Health and readiness

- Liveness answers whether the process is stuck; keep it cheap and independent of downstreams.
- Readiness answers whether it should receive traffic; it fails during startup and shutdown and when a required dependency is down.
- A health endpoint that checks the database makes a database blip restart every instance; separate the two probes.

## Runbook entries to write

- How to see the logs and traces for one request.
- The signals that mean a stuck event loop: timer lag and request latency rise together.
- How to restart, drain and roll back.
- Which environment variables exist, which are secret and who rotates them.
