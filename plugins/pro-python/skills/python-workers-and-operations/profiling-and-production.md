# Profiling and production

Detail for [SKILL.md](SKILL.md).
Server and library statements follow documentation checked on 2026-12-28 where [sources.md](sources.md) says so.
Tool options change: check current documentation.

## Profile before changing

1. Define the workload: one request type, one task, one script, with realistic data size.
2. Measure wall time first. Is the time CPU, waiting on IO or waiting on a lock?
3. Pick the tool for that answer.
4. Change one thing and measure again.
5. Record the tool, the command and the workload next to the result.
   A number without a workload is not evidence.

## Tools

| Question | Tool |
| --- | --- |
| Where does CPU time go in a script | `cProfile` with `snakeviz` or `pstats`, or `python -X importtime` for start-up |
| What is a running process doing | `py-spy dump` for a stack and `py-spy record` for a flame graph, no code change |
| Which lines are slow | A line profiler on the one function found above |
| Where does memory go | `tracemalloc` snapshots compared over time; a heap tool such as memray |
| Slow queries | The database's slow query log and `EXPLAIN`, not Python profiling |
| Slow in async code | `asyncio` debug mode (reports slow callbacks) and a sampling profiler |

Sampling profilers are lighter than tracing ones and are safer on a live process.
Attaching to a production process needs permission and a plan; ask first.

## Common causes

- N+1 queries and per-row network calls.
- JSON or Pydantic work repeated in a loop.
- A list used for membership tests where a set fits.
- String building in a loop.
- Regular expressions compiled inside a function in a hot path.
- Blocking calls in a coroutine, which show as high latency with low CPU.
- Unbounded caches and global lists, which show as memory that never drops.

## Processes

- gunicorn manages worker processes for WSGI apps; with uvicorn workers it serves ASGI apps.
  Check the current documentation of both for the worker class name and options.
- Worker count: start from the CPU count for CPU-bound work and measure, since IO-bound async services may need fewer processes with more concurrency.
- Memory grows per worker; multiply before choosing a count.
- Pre-load the app only if the code is fork-safe: open no sockets or pools before forking, or create them after.
- Recycle workers (`max_requests` with jitter) as a safety net for slow leaks, not as a fix.
- Set the graceful timeout below the platform's kill grace period.
- Health checks: a cheap liveness endpoint and a readiness endpoint that checks dependencies.

## Logging

- Structured logs: one JSON object per line with level, time, message, request or task id and a few fields.
  `structlog` or the standard `logging` with a JSON formatter both work.
- Log with parameters, not pre-built strings: `log.info("charge", order_id=oid)` with structlog, or `log.info("charge", extra={"order_id": oid})` with the standard `logging` module.
- Never log secrets, tokens, card data or whole payloads.
- Bind a correlation id at the edge (middleware or task start) so every line carries it.
- `logging.exception` inside `except` keeps the traceback; do not swallow it.
- Configure logging once at start-up, not per module.

## OpenTelemetry

- The Python SDK and auto-instrumentation packages cover common frameworks and clients; check the project docs for the current setup.
- Name the service, set a deployment environment attribute and sample deliberately.
- Add manual spans around the business step (`capture_payment`), not every function.
- Propagate trace context into queue messages so a task joins the request's trace.
- Keep high-cardinality values (user ids, order ids) as span attributes, not metric labels.

## Configuration

- Typed settings loaded once; fail at start-up on a missing required value.
- Secrets from the environment or a secret manager; none in the repository or the image.
- The same image runs in every environment with different settings.

## Release checks

- Dependencies installed from the lock file with hashes where the tool supports it.
- The image runs as a non-root user.
- The migration step runs once per deploy.
- A rollback path exists for code and for the migration.
