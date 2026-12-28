# Workers and queues

Detail for [SKILL.md](SKILL.md).
Celery behaviour here follows the Celery documentation checked on 2026-12-28; see [sources.md](sources.md).
Broker-specific limits were not fetched: check the current documentation of your broker.

## Choosing

| Tool | Fits | Watch for |
| --- | --- | --- |
| Celery | Many task types, scheduling, several brokers | Many settings, each with a default that matters |
| RQ | Simple Redis jobs, small teams | Fewer retry features; build idempotency yourself |
| Arq | asyncio code on Redis | Smaller ecosystem; read its retry and job-timeout semantics |
| `asyncio.TaskGroup` | Concurrency inside one process | Not durable: a restart loses everything |
| FastAPI `BackgroundTasks` | Quick best-effort follow-up | Same process, no retry |

Pick durable queues for anything that must survive a restart.

## Retries

- Retry only errors that can go away: timeouts, connection resets, 429 and 503.
- Celery supports `autoretry_for`, `retry_backoff`, `retry_backoff_max` and `retry_jitter`. `max_retries` caps attempts.
- Jitter stops a fleet of tasks retrying in step.
- A task that raises after `max_retries` goes to a dead-letter path or an alert; do not drop it silently.
- Wrap a call with `self.retry(exc=exc)` only where you know the call is safe to repeat.

## Idempotency

Celery's own docs describe an idempotent task as one that causes no unintended effect when called more than once with the same arguments.
The default is early acknowledgement so a started task is never run again.
`acks_late` acknowledges after the task returns. The docs state that the task may then run more than once if the worker crashes mid-execution.

Making a task safe to run twice:

1. Choose a key from the business fact (`order_id` plus the action), not from the attempt.
2. Send the key to the downstream system when it supports one.
3. Record the outcome in your own database under a unique constraint on the key.
4. On start, look up the key: done means return the stored result, in progress means wait or defer, absent means claim it.
5. Make the claim and the side effect recoverable: a reconcile job finds claims with no outcome.

Where the downstream has no key, write the intent first and ask it for the result before repeating.

## Acknowledgement and timeouts

| Setting | Effect | Risk |
| --- | --- | --- |
| Early ack (default) | No re-run after start | A crash loses the job |
| `acks_late` | Re-run after a crash | Duplicates; needs idempotency |
| `task_time_limit` | Kills a task past the limit | Mid-task kill leaves partial work |
| Visibility timeout (Redis, SQS) | Redelivers an unacknowledged message after the limit | A task longer than the timeout runs twice |
| `worker_prefetch_multiplier` | How many messages a worker reserves | Long tasks plus a high prefetch starve other workers |

Keep the time limit below the redelivery window and the redelivery window above the longest healthy task.
Using `acks_late` together with a kill on timeout is a duplicate-run source; test it.

## Arguments and transactions

- Pass ids and plain values.
- Enqueue after the transaction commits (`transaction.on_commit` in Django, an after-commit hook in SQLAlchemy).
  A task that starts before the row is visible fails or reads stale data.
- Reload state inside the task; the world has changed since it was queued.

## Graceful shutdown

- Celery warm shutdown on SIGTERM finishes the running task and stops taking new ones.
- Check that the platform's grace period is longer than the longest task, or that the task can be cut safely.
- Containers: run the worker as PID 1 or use an init so signals arrive.
- Async services: handle SIGTERM by stopping intake, awaiting in-flight work with a deadline and then closing clients.

## asyncio concurrency

- `asyncio.TaskGroup` owns its child tasks: if one fails the others are cancelled and errors surface as an exception group.
- A bare `create_task` needs a stored reference and an error path.
- Use `asyncio.timeout()` around calls that can hang.
- Limit concurrency with a semaphore when calling a rate-limited service.
- `asyncio.to_thread` moves a blocking call off the loop; a CPU-heavy one needs a process pool.
- Do not catch `CancelledError` and carry on.

## Operations

- Log the task id, the idempotency key and the attempt number on every line.
- Alert on queue age, not only queue length.
- Expose a way to replay one dead-lettered task by key.
