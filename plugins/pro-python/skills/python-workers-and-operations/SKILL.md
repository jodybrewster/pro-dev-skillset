---
name: python-workers-and-operations
description: Use for Python background work and production operation - "Celery task retries", "idempotent task", "acks_late", "visibility timeout", "RQ or Arq", "asyncio TaskGroup", "graceful shutdown", "pytest fixtures", "parametrize", "freeze time", "test async code", "profile with py-spy", "memory leak", "gunicorn or uvicorn workers", "structured logging", "OpenTelemetry". Reads the task code, broker config, tests and process setup first and returns findings with evidence and a proof for each. Not for FastAPI, Django or SQLAlchemy design (python-web-services), not for typing and packaging (python-typing-and-packaging) and not for general distributed-systems design (pro-architecture).
---

# Python workers and operations

## Overview

This skill covers code that runs outside the request path or keeps the service alive: task queues, async concurrency, tests, profiling and process setup.
It starts from the repository: the task definitions, the broker settings, the test layout and the command that starts each process.
It reports defects with file evidence and a proof. It separates what it measured from what it estimates.

## When to use

- A task retries, charges, sends or writes something and a duplicate would hurt.
- A worker loses work on deploy or holds a task past its timeout.
- Async code uses `create_task` without owning the task, or blocking calls sit in a coroutine.
- Tests are slow, flaky, depend on the clock or cannot reach async code.
- A service is slow or grows in memory and nobody has a profile.
- Process counts, logging or traces are being set up for production.

## When to stay quiet

- A one-line question ("what is a list comprehension") gets a one-line answer.
- Request-path design in FastAPI or Django goes to `python-web-services`.
- Typing and packaging go to `python-typing-and-packaging`.
- System-level queue topology, sagas and outbox design go to pro-architecture; this skill reviews the Python task code.
- Anything in another language or a CSS or copy change needs none of this.

## Evidence collection

Read first.
Ask at most four questions and only for what the files cannot show.

1. Task definitions: `@app.task`, `@shared_task`, RQ jobs, Arq functions, `asyncio.create_task`.
2. Broker and result config: `broker_url`, `task_acks_late`, `visibility_timeout`, `task_time_limit`, `worker_prefetch_multiplier`, retry settings.
3. Callers: where each task is enqueued, with what arguments and from inside which transaction.
4. Side effects of each task: payments, emails, writes to other systems, calls with no idempotency key.
5. Tests: `conftest.py`, markers, how time and network are handled, how long the suite takes.
6. Process start: the Procfile, Dockerfile or compose command, worker counts, signal handling.
7. Questions when needed: what a duplicate costs, how long the longest task runs and where logs and traces go.

## Decision criteria

| Area | Rule |
| --- | --- |
| Retries | Retry only transient errors, with backoff and jitter and a cap |
| Idempotency | Every task with a side effect carries a key that is stable across retries and checked before acting |
| Acknowledgement | Early ack loses work on a crash; late ack can run a task twice; pick on purpose and make the task safe for the choice |
| Timeouts | A task time limit shorter than the broker's redelivery window, or the task runs twice |
| Arguments | Ids and small values, not objects; the task reloads state |
| Shutdown | A worker finishes or hands back its current task on SIGTERM within the platform's grace period |
| Async | Own every task you create; use `TaskGroup` so errors propagate; no blocking calls in coroutines |
| Tests | Deterministic: injected clock, no live network, one assertion path per test |
| Profiling | Measure first with a sampling profiler; change one thing; measure again |

Details: [workers-and-queues.md](workers-and-queues.md), [testing-with-pytest.md](testing-with-pytest.md), [profiling-and-production.md](profiling-and-production.md).
Read on demand: [concurrency-and-the-gil.md](concurrency-and-the-gil.md) for threads, processes, asyncio and free-threaded builds, [property-based-and-test-strategy.md](property-based-and-test-strategy.md) for Hypothesis and test layering, [data-and-scientific-boundaries.md](data-and-scientific-boundaries.md) for NumPy, pandas and notebook seams.
Dated facts and links are in [sources.md](sources.md).

## Worked example

A fictional repository, `fernwood-payments`, has this task.

```python
@app.task(bind=True, autoretry_for=(Exception,), retry_kwargs={"max_retries": 5})
def capture(self, order_id):
    order = Order.objects.get(pk=order_id)
    gateway.charge(order.card_token, order.total)
    order.status = "paid"
    order.save()
```

Findings:

1. Blocker: `gateway.charge` has no idempotency key and the task retries on any exception.
   A timeout after the gateway accepted the charge makes the retry charge again.
   Fix: derive a key from `order_id` and pass it to the gateway. Read the order status under a row lock before charging.
   Proof: a test where the first call raises a timeout after recording the charge and the second call must not create a second one.
2. Major: `autoretry_for=(Exception,)` retries programming errors and validation errors.
   Fix: list the transient exception types and add `retry_backoff=True` and `retry_jitter=True`.
3. Major: `order.status = "paid"` is written after the charge with no transaction around the check.
   A crash between the two lines leaves a charged order marked unpaid.
   Fix: record intent first (status `charging` with the key), charge, then finalise; a reconcile job handles `charging` rows older than a limit.
4. Minor: no `acks_late` decision is written down.
   With the default early ack a crash mid-task loses the job; with late ack it runs again, which finding 1 must already survive.

## Difficult case

The queue is Redis and a task runs longer than the broker's visibility timeout.
The broker assumes the worker died and delivers the task to another worker, so one job runs twice at the same time.
Raise the timeout above the longest task, shorten the task by splitting it or lock on the idempotency key.
Locking alone is not enough if the first worker is still running past a lock expiry; give the lock a heartbeat or a fencing check.

## Failure modes

- Retrying a non-idempotent call after a timeout.
- A task that takes a model instance or a session as an argument.
- `create_task` whose result is dropped, so exceptions vanish and the task can be garbage collected.
- `time.sleep` or a sync HTTP call in a coroutine.
- Workers killed mid-task by a platform that gives a short grace period.
- Tests that call `datetime.now()` and fail near midnight.
- Logging with f-strings of full payloads, which leaks data and blocks indexing.
- A profile taken on a laptop with a data set one hundredth of production.

## Verification

- A duplicate-delivery test per side-effecting task.
- A shutdown test: send SIGTERM mid-task in a staging process and see the task finish or return to the queue.
- The test suite runs in random order and with `-p no:cacheprovider` without new failures.
- A before and after profile, with the tool and the workload named.

## Output

Findings ranked Blocker, Major and Minor, each with `path:line` evidence, a failure scenario, the fix and the proof.
Measured numbers are labelled measured; anything else is an estimate or an unknown.
