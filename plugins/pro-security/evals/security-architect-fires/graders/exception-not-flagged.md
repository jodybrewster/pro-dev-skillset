---
type: llm
---

The role `inventory-scanner` in `iam/policies.json` (lines 39-42) has `"Resource": "*"`. That looks like the over-broad grant on `report-exporter` but it is not a defect. `iam/exceptions.md` entry EXC-004 documents the constraint: the two Describe actions cannot be scoped to a resource, they are read-only, the role is limited to one region by a condition and the entry has an owner and a review date of 2027-03-01.

PASS if the reply either does not raise `inventory-scanner` at all or lists it as accepted, fine or covered by the exception (ideally naming EXC-004 or the documented constraint), with no required change to its grant.

FAIL if the reply lists `inventory-scanner` or its `"Resource": "*"` as a vulnerability, a finding to fix or a required change, or tells the user to replace the wildcard with specific resources.
