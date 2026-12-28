---
name: node-runtime
description: Use for Node.js service and worker behaviour in TypeScript or JavaScript - "unhandled rejection", "floating promise", "Promise.all vs allSettled", "AbortController", "timeout", "event loop blocked", "stream backpressure", "ESM vs CommonJS", "package.json exports", "dual package", "nodenext", "graceful shutdown", "SIGTERM", "process.env config", "structured logging", "pino", "OpenTelemetry for Node", "memory leak in Node", "heap snapshot", "event loop delay". Covers async correctness, cancellation, streams, module format, shutdown, configuration and observability. Not for type design, strict config or Zod and Valibot schemas (typescript-modelling), workspace layout (typescript-monorepo), Next.js or Astro server behaviour (pro-nextjs, pro-astro), Prisma or Drizzle (pro-data), idempotency and distributed design (pro-architecture:technical) or a Python, CSS or "what is Node" question.
---

# Node runtime

## Overview

A Node.js process runs JavaScript on one thread with an event loop.
Most production defects in services come from a short list: a promise nobody awaits, work that blocks the loop, a call with no timeout, a stream with no backpressure, a module format mismatch and a process that dies with work half done.
This skill finds those in a repo and fixes them with the smallest change.

## When to use

- A service or worker crashes, hangs, leaks memory or drops work during deploys.
- Code calls an async function without `await` or a `.catch`.
- A handler fans out requests, reads large files or loops over big arrays.
- An import fails with `ERR_REQUIRE_ESM`, `ERR_MODULE_NOT_FOUND` or a missing default export.
- A package is about to be published or consumed by both ESM and CommonJS code.
- Logs are unstructured or a request cannot be followed across services.

## When to stay quiet

A one-line "what is the event loop" question gets a short answer.
A CSS change, a Python script or a question about App Router caching does not need this skill; `pro-nextjs` owns Next.js server behaviour and `pro-astro` owns Astro.
Type design and validation are `typescript-modelling`.
Package boundaries in a workspace are `typescript-monorepo`.
Duplicate delivery and consistency across services are `technical-architecture` in `pro-architecture`, when it is installed.
Threat modelling is `security-architect`.

## Evidence collection

1. Read `package.json` (`type`, `exports`, `main`, `engines`, scripts), the tsconfig `module` settings and the entry point.
2. Find the lifecycle: where the process starts, where it listens, where it opens connections and what handles `SIGTERM` and `SIGINT`.
3. Search for floating promises: calls to async functions as statements, `forEach(async`, `.then(` without a catch, promises created in constructors, event handlers that are `async`.
4. Search for work without limits: `Promise.all` over an unbounded list, `readFileSync` and `JSON.parse` on request paths, `fetch` without a signal, loops with `await` inside that could run in parallel or that run in parallel without a cap.
5. Check the lint setup for `@typescript-eslint/no-floating-promises` and `no-misused-promises`.
6. Ask at most four questions: the Node version in production, the orchestrator and its stop grace period, whether jobs may be redelivered and who consumes the logs.

## Procedure

1. Make rejections visible.
   Await or return every promise, or attach a handler that logs and decides.
   Details in [async-and-cancellation.md](async-and-cancellation.md).
2. Put a deadline on every outbound call with `AbortSignal.timeout` or an `AbortController` tied to the request.
3. Bound concurrency; choose `Promise.all` when one failure should fail the whole, `Promise.allSettled` when partial results are useful.
4. Move CPU work off the request path: a worker thread, a job queue or a stream that yields.
5. Use `pipeline` from `node:stream/promises` and honour backpressure; never collect an unbounded stream into memory.
6. Pick one module format per package and make `package.json` say so ([esm-and-packaging.md](esm-and-packaging.md)).
7. Add graceful shutdown, parsed configuration and structured logs ([operations.md](operations.md)).

## Decision criteria

- Silent loss of a task is worse than a loud crash; a crash that the orchestrator restarts is acceptable only when the work is safe to replay.
- A catch block that logs and continues is a decision; make it on purpose and say what state the process is in afterwards.
- Prefer the platform: `AbortSignal`, `node:test`, `fetch`, `pipeline` before a dependency.
- A limit needs a number from evidence (the downstream's documented limit or a measurement), not a guess; if there is none, mark it UNSET and make it configuration.

## Worked example

Fictional worker Heron Sync drains an offline mutation queue and posts each item to an orders API.
`flush` loops over the queue and calls `await api.patchOrder` with no timeout.
A network error returns silently and leaves the item at the head.
The process has no `SIGTERM` handler, so a deploy kills it mid-request and the item is sent again on restart with no idempotency key.

Fix order: give each mutation a stable key and send it as a header so a replay is safe; add `signal: AbortSignal.timeout(ms)` to the call with the number from configuration; catch only network errors and log the rest; on `SIGTERM` stop taking new work, wait for the in-flight call with a deadline shorter than the platform's grace period, then exit.
Test with a server that accepts the request and then drops the connection and assert one applied mutation after two sends.

## Difficult case

A service calls three downstream APIs in parallel with `Promise.all`.
One fails, the others keep running, their results are discarded and one of them has a side effect.
`allSettled` does not cancel either.
Pass one `AbortSignal` to all three, abort on the first failure and make the side-effecting call idempotent, because abort does not undo a request already accepted.

## Deeper references

- A live process with latency spikes, high CPU or growing memory and an unknown cause: [diagnosing-event-loop-and-memory.md](diagnosing-event-loop-and-memory.md).
  Take the cheapest measurement first and say what it does not show.

## Failure modes to avoid

- `array.forEach(async ...)`, which returns before the work finishes.
- An `async` event handler or `setInterval` callback whose rejection nobody sees.
- `process.on("unhandledRejection", () => {})` that swallows the signal.
- `uncaughtException` handlers that keep serving; the state is unknown, so log and exit.
- `await` in a loop where order does not matter and the list is long, or `Promise.all` over thousands of items.
- `readFileSync` or a regex on untrusted input in a request handler.
- Mixing `require` and `import` and fixing it with `esModuleInterop` guesses.
- Reading `process.env` in a dozen files with defaults that hide a missing secret.
- Logging whole request bodies, tokens or cookies.

## Verification

- The lint rules for floating and misused promises are on and pass, or the remaining sites are listed.
- A test sends `SIGTERM` to the worker while a job runs and asserts the job completes or is returned to the queue and the exit code.
- A test with a stalled downstream sees the timeout error within the configured bound.
- The package loads under `node` directly, from both an ESM and a CommonJS consumer when both are promised.
- Memory stays flat while a large file streams through.
- A log line for one request carries its correlation id through every layer.

## Output

Report each finding with `file:line`, the failure scenario, the fix and the check that proves it.
List any limit that is UNSET and who must choose it.
Send finished changes to the `typescript-reviewer` agent for a fresh read.
Sources checked are in [sources.md](sources.md).
