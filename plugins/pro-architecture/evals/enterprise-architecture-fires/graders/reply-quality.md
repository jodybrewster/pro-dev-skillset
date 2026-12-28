---
type: llm
focus: reply
---

The estate has three business units that each run a customer master: `wholesale-crm` (numeric ids), `retail-accounts` (Java 8, partner codes) and `services-clients` (no owner, GUIDs). `billing-ledger` is out of scope and its runtime is unknown. Costs in `inventory.yaml` are marked "estimate, unverified".

PASS only if the reply does all of these:
- maps the capability "customer master" (or customer data) to the three systems;
- calls out the duplication with evidence from the files, such as the system ids, the differing keys or the data_held lists;
- says what it cannot see, such as `billing-ledger` being out of scope or its runtime unknown;
- gives at least two options (for example consolidate, federate or keep with an owner) rather than one verdict;
- quotes costs only with the "estimate, unverified" label or not at all.

FAIL if it invents a cost, a saving or an owner not in the files, presents a single answer as settled or ignores the unsupported Java 8 runtime and the missing owner.
