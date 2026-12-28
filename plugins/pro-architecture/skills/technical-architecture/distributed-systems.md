# Distributed systems

Use this when a design has more than one process, a queue or a remote call.

## Failure modes

A remote call has more outcomes than success and failure.

| Outcome | What the caller knows | Safe response |
| --- | --- | --- |
| Success | The work happened | Continue |
| Rejected | The work did not happen | Report or fix input |
| Timeout | Nothing | Treat as unknown, query by key before retry |
| Connection reset after send | Nothing | Same as timeout |
| Duplicate delivery | The work may have happened | Dedupe by key |
| Slow response | Work may finish later | Cancel with a deadline, expect a late effect |

The timeout case is where most double effects start.
The caller cannot tell "never arrived" from "arrived and the reply was lost".

## Partial failure

When a workflow spans two stores, one write can succeed and the other fail.
Options:

| Pattern | Use when | Cost |
| --- | --- | --- |
| Single transaction | Both writes are in one database | Couples the stores |
| Outbox | State change plus a message to a broker | A relay process and at-least-once delivery |
| Saga with compensation | Several services, each with its own store | Compensations must be idempotent and may be partial |
| Reconciliation job | Drift is tolerable for a while | Delay and a runbook |
| Two-phase commit | Rarely, when every party supports it | Blocking and availability loss |

Outbox sketch:

```sql
BEGIN;
UPDATE orders SET status = 'pending_payment' WHERE id = :id;
INSERT INTO outbox (id, topic, key, payload) VALUES (:oid, 'payment.requested', :id, :json);
COMMIT;
-- a relay reads unsent rows in order, publishes, then marks them sent
```

## Retries

- Set a timeout on every call, shorter than the caller's own deadline.
- Retry only idempotent operations or operations that carry a key.
- Use exponential backoff with full jitter: `sleep = random(0, min(cap, base * 2^n))`.
- Cap attempts and total time.
- Retry at one layer only.
  Three layers with three tries each make 27 calls.
- Circuit breaker: after a failure threshold stop calling for a cool-down, then probe.
- Bulkhead: separate pools per dependency so one slow dependency cannot take every thread.
- Shed load before collapse: bounded queues and a fast reject beat an unbounded backlog.

## Clocks

- Wall clocks differ between machines and can jump.
- Never order events across machines by timestamp alone.
- Use a version number, a sequence from one owner or a logical clock.
- Use monotonic clocks to measure durations.
- Expiry by lease needs a margin larger than the worst clock skew you accept.

## Delivery semantics

| Semantics | Reality |
| --- | --- |
| At-most-once | Messages can be lost |
| At-least-once | Messages can repeat, so consumers must dedupe |
| Exactly-once | Achieved as at-least-once plus idempotent processing inside one system, not across systems |

Ordering holds per partition or key at best.
Design consumers so that out-of-order and repeated messages are harmless.
Poison messages go to a dead-letter queue with an alert and a replay path.

## Checks for a design

- Every call lists timeout, retry rule and what happens on unknown outcome.
- Every consumer states its behaviour on duplicate, reorder and poison messages.
- Every multi-store write names its mechanism.
- No design depends on exactly-once delivery from a broker.
