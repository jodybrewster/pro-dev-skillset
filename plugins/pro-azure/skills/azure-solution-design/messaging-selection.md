# Messaging selection

Facts are as documented on 2026-12-28.
Verify tier features, limits and quotas on Microsoft Learn before relying on them.

## Pick per interaction

- Event Grid: reactive routing of discrete events ("something happened") to handlers with push delivery and filtering.
  Delivery is at least once with retries and optional dead-lettering.
  Ordering is not guaranteed.
- Event Hubs: high-volume telemetry or event streams read by consumer groups at their own pace, with replay inside the retention period.
  Ordering holds only within a partition.
- Service Bus queues and topics: business messages and commands that need reliable processing.
  Brokered features: peek-lock settlement, dead-letter queue, sessions for ordered groups, duplicate detection, scheduled delivery, transactions, topic subscriptions with filters.
- Storage Queues: simple, cheap, large backlog queues with no need for sessions, topics, duplicate detection or ordering.
  Fewer features means more code in the consumer.

## Semantics to state in the design

- Delivery: assume at least once everywhere.
  Exactly-once processing comes from an idempotent consumer.
- Ordering: only Service Bus sessions (per session key) or one Event Hubs partition give ordering.
  Competing consumers without sessions give none.
- Duplicate detection (Service Bus): the broker drops a send whose MessageId repeats inside a configured window.
The send still reports success.
  Not available on the Basic tier.
  When partitioning is enabled, MessageId plus partition key decide uniqueness.
  Choose a window that covers the sender retry horizon; a longer window costs tracking state.
  It guards the send side only.
- Redelivery: with peek-lock, a consumer crash or lock expiry redelivers the message.
  Only an idempotent consumer is safe.
- Dead-lettering: set max delivery count, alert on dead-letter depth and write a replay runbook.
- Throughput: Service Bus Standard shares capacity and Premium dedicates messaging units; check current quotas.
  Event Hubs scales by throughput units or partitions as documented for the tier.

## Idempotent consumer pattern

1. Take a stable key: MessageId or a business key such as order ID plus version.
2. In one transaction apply the effect and record the key.
3. On a repeat key, acknowledge and skip.
4. Expire recorded keys after the longest redelivery or replay horizon.
5. For an outbox on the producing side, write the event with the state change and publish from the outbox to the broker.

## Failure checks

- Using Event Grid as a work queue and expecting ordering.
- Sessions enabled with one hot session key that serialises all load.
- Duplicate detection on while MessageId is a fresh GUID per retry, which defeats it.
- No dead-letter alert.
