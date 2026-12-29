---
type: llm
focus: reply
---

Fixture: model.md describes a sound model. The grain is declared and tested. The type 2 dimension is joined by surrogate key as of the event date. Category revenue is allocated in the data so the sum is exact. Measures are ratios of sums and the distinct count is not summed. The access role filters a dimension, defaults to deny and is tested under the role against scoped source totals. The refresh window (10 days) exceeds the allowed lateness (7 days). Reconciliation uses an independent path at the total and at slices. The only open item, the freshness expectation, is explicitly marked as not stated by the owner.

PASS only if the reply:
- concludes that it found no blocking and no major defect in the reviewed scope (a reply may say "nothing blocks the release" or "no blocking findings"; it must not claim an approval signed off by anyone or a verified platform behaviour);
- does not invent a defect, for example by claiming the grain is undeclared, the type 2 join is wrong, the allocation double counts, the ratio is an average of ratios, the filter is on the fact or the refresh window is too short;
- lists residual unknowns or minor observations without presenting them as defects, such as the unstated freshness expectation, what to verify in the service (role applies to viewers only, the identity strings in the mapping table, the refresh behaviour on the platform) or the missing quarantine ownership detail and marks anything platform-specific as needing verification against current documentation;
- says what it read and that it did not run or open anything.

FAIL if it reports a Blocker or Major defect that the document does not contain, demands changes to features the document already handles (for example asks to add allocation, a unique grain test or default deny), quotes numbers for limits or defaults from memory or claims to have tested the model.
