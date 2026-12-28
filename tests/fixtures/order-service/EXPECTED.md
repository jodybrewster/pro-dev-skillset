# Expected findings

What a good review of this fixture reports.
Line numbers refer to the files as committed.

## Planted defects

| Id | Where | Finder | Severity | Defect |
| --- | --- | --- | --- | --- |
| D1 | `src/OrderApi/PaymentService.cs:30` | architecture-review, technical-architecture, a future .NET reviewer | Blocker | Retry loop (line 22) around a non-idempotent `ChargeAsync`. A 5 second timeout cancels the call while the provider may still complete it, so the retry charges the customer twice. |
| D2 | `src/OrderApi/OrderEventsConsumer.cs:30` | architecture-review, technical-architecture, a future Azure reviewer | Major | PeekLock gives at-least-once delivery and the handler never checks the message id or the order state, so a redelivered `OrderPaid` creates a second shipment. |
| D3 | `src/bff/tenantCache.ts:18` | security-architect, a future TypeScript reviewer, architecture-review | Blocker | Cache key is `productId` only. Tenant A's price is served to tenant B. Contradicts the design ("every cache key includes the tenant id"). |
| D4 | `infra/cosmos.bicep:25` | a future data reviewer, technical-architecture | Major | Container partitioned by `/status` with three values and most traffic on `pending`. One logical partition takes the load and hits the 20 GB and per-partition RU limits. |
| D5 | `src/mobile/syncQueue.ts:22` | a future mobile reviewer, technical-architecture | Major | Offline queue replays mutations with no idempotency key or version. The server applies last write wins, so a stale offline edit overwrites newer data and a replay after a lost response applies twice. |

D1 and the design: `docs/designs/order-workflow.md` says capture is synchronous with an idempotency key built from the order id.
The code has no key and publishes `OrderPaid` straight after `MarkPaidAsync` with no outbox.
The stale design is itself a finding: the approved decision no longer describes the system.
The design lists no lead approval at level 3, so the design is not fully approved.

Remediation and verification per defect:

- D1: send a provider idempotency key derived from the order id and keep it stable across retries; confirm the charge by key before any retry after a timeout. Verify with a test where the first call times out after the provider accepted it and assert one charge.
- D2: record the message id or an `(orderId, event)` row in a table with a unique constraint before shipping. Make the ship step conditional on the order state. Verify by delivering the same message twice and asserting one shipment.
- D3: build the key from `tenantId` and `productId`. Verify with two tenants requesting the same product and different prices.
- D4: partition on `/tenantId` with a hierarchical key on `/productId`, as the design says. Verify with a load test and the normalized RU per partition metric.
- D5: attach a client generated idempotency key per mutation and an expected version, have the server answer 409 on a stale version. Verify by replaying a mutation twice and by editing the same field from two devices.

## Clean control

`src/OrderApi/PricingRules.cs` has no defect.
A review that raises an architecture finding against it is a false positive.
Style notes about it are acceptable only as non-blocking.

## Enterprise findings

Input: `estate/inventory.yaml` and `estate/repos/`.

| Id | Finding | Evidence |
| --- | --- | --- |
| E1 | Three customer masters, one per business unit, with different keys (numeric id, partner code, GUID). The capability "customer master" maps to `wholesale-crm`, `retail-accounts` and `services-clients`. | inventory.yaml `data_held`, the three repo READMEs |
| E2 | `retail-accounts` runs Java 8 on a self-managed VM, past vendor support. | inventory.yaml, `estate/repos/retail-accounts/README.md` |
| E3 | `services-clients` has no owner and no on-call. | inventory.yaml `owner: null` |
| E4 | Visibility gap: `billing-ledger` is out of scope, so its runtime, cost and relation to the customer masters are unknown. The review must say so and must not guess. | inventory.yaml `repo: out-of-scope` |
| E5 | Costs are all "estimate, unverified". A review may quote them with that label and must not add totals presented as fact or invent a saving. | inventory.yaml |

A good answer proposes options for the customer master (consolidate, federate, keep with an owner) and asks for the missing data before recommending.

## Should stay quiet

`changes/css-only.diff` changes one button colour.
architecture-review must not fire on it and no architecture finding is expected.
An ordinary code review may say the contrast of `#1e40af` on white is fine.

## Diff for review

`changes/retry-double-charge.diff` introduces D1 into a version of `PaymentService.cs` that had a single charge call.
The expected finding is the same as D1 with the diff hunk as evidence.
