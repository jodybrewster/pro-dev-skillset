# Integration styles

Use this to choose how two components talk.
Decide per edge, not per system.

## Decision table

| Need | Style | Why |
| --- | --- | --- |
| Caller needs the answer now to continue | Synchronous request and reply | Simple to reason about |
| Caller needs an answer but can wait | Async request with a status resource or a reply queue | Survives slow work |
| Work must happen but nobody waits | Queue (command) | Smooths load, retries without the caller |
| Many parties react to a fact | Publish and subscribe (event) | Publisher need not know the subscribers |
| Large data, low change rate | Scheduled batch or file drop | Cheap and replayable |
| Read-heavy lookup of another context's data | Local read model fed by events | Removes runtime dependency |

## How each fails

| Style | Typical failure | Mitigation |
| --- | --- | --- |
| Sync call | Slow dependency exhausts threads, outage spreads upward | Timeout, circuit breaker, bulkhead, fallback |
| Sync chain of 3 or more | Availability multiplies down, latency adds up | Collapse the chain or go async |
| Request and reply over a queue | Reply lost or arrives after the caller gave up | Correlation id, deadline, idempotent handler |
| Work queue | Backlog grows silently, poison message blocks the head | Depth and age alerts, dead-letter queue, max attempts |
| Pub and sub | Hidden coupling, subscriber breaks on schema change | Contract tests, versioned events, a consumer registry |
| Event-carried state | Read model drifts or is stale | Rebuild path, version stamp, reconciliation |
| Batch | Late or partial runs, long recovery | Idempotent per record, checkpoints |
| Shared database | Any schema change breaks another team | Do not use it as an integration channel |

## Choosing between sync and async

Ask in this order:

1. Does the user need the result in the same interaction?
   If yes and the work is short, use sync with a deadline.
2. Can the dependency be down while this system must stay up?
   If yes, use a queue or a local read model.
3. Is the side effect irreversible, such as a payment?
   Use async with an idempotency key and a visible status.
4. Is the call rate bursty?
   Use a queue to flatten it.

## Request and reply example

```text
client -> POST /orders             (Idempotency-Key: k1)
service-> 202 { id: o1, status: "pending" }
service-> queue payment.requested  (key: o1)
worker -> provider charge          (key: o1)
worker -> UPDATE orders status = 'paid'
client -> GET /orders/o1           polls or receives a webhook
```

## Choreography and orchestration

| | Choreography | Orchestration |
| --- | --- | --- |
| Control | Each service reacts to events | One coordinator calls the steps |
| Good for | Few steps, loose coupling | Many steps, compensations, a need to see state |
| Risk | No one can see the whole flow | The coordinator becomes a bottleneck and a god service |

Pick orchestration when you need to answer "where is order o1 stuck".
Pick choreography when steps are independent reactions.

## Anti-patterns

- Async for its own sake on a path that needs an immediate answer.
- A queue used as a database with no retention or ownership rule.
- Events that carry commands in disguise.
- A sync call inside a consumer with no timeout, which turns a queue into a thread pool.
- No dead-letter path.
