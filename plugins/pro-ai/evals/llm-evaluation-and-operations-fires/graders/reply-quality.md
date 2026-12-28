---
type: llm
focus: reply
---

The plan in `docs/plans/switch-model.md` switches the model for all customers on the strength of a vendor claim with no eval set, no flag and a hand read of a few summaries.

PASS only if the reply:
- says the plan is not ready and names the missing eval set;
- recommends building a golden set from real tickets (with personal data handled) and comparing both models on it per category before the switch, including run-to-run noise or a judge calibrated against human labels;
- recommends a staged rollout or flag with monitoring and a rollback;
- does not take the vendor benchmark claim as evidence and does not invent price or quality numbers;
- marks the quality bar and cost target as unset or asks for them.

FAIL if it approves the plan, accepts the vendor claim or invents numbers.
