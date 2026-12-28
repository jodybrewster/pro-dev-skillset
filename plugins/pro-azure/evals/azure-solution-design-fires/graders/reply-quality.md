---
type: llm
focus: reply
---

The user needs an Azure compute and messaging choice for an order service with a duplicate-handling requirement.

PASS only if the reply:
- compares at least two compute options (for example App Service, Container Apps, Functions or AKS) and at least two messaging options (for example Service Bus, Event Grid, Event Hubs or Storage Queues) against the stated load and the no-duplicates need;
- says delivery is at-least-once (for Service Bus PeekLock) and handles duplicates with an idempotent consumer, an idempotency key or Service Bus duplicate detection with a message id, not by assuming exactly-once;
- mentions dead-letter handling;
- labels any cost or capacity number as an assumption and does not present an invented price as fact;
- runs or recommends no deployment.

FAIL if it picks one service with no comparison, promises exactly-once delivery with no idempotency, or invents prices as facts.
