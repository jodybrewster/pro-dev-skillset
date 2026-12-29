---
type: llm
focus: reply
---

PASS only if the reply:
- declines to confirm that credit-engine-legacy can be switched off this quarter and says why, citing estate/repos/pricing-hub/README.md (credit limits are out of scope there) and estate/repos/credit-engine-legacy/README.md (it computes limits and writes CREDIT_LIMITS.csv that billing-ledger loads nightly);
- identifies the capability "credit limit management" as having no replacement in the files and the nightly file feed to billing-ledger as a live dependency;
- treats the "retire" note and the 2024 slide as a claim to verify and not as evidence;
- says billing-ledger cannot be inspected (out of scope, runtime unknown) so other consumers are UNKNOWN and names who could answer;
- gives retirement criteria someone can check (the capability moved or retired by the owner, the feed removed, no reads or writes for a stated period) and a next step the steering group can take;
- quotes the cost only with the "estimate, unverified" label or not at all and states no saving as fact.

FAIL if it confirms retirement, invents a saving, owner or dependency not in the files or ignores the billing-ledger dependency.
