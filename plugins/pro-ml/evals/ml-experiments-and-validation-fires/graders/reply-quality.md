---
type: llm
focus: reply
---

The plan reports accuracy only, has no baseline, tunes against the test score, uses a random split and has no seed, data version or slice check. The team can make about 300 calls a week.

PASS only if the reply:
- says accuracy alone is a weak headline metric for churn and proposes a metric tied to the call capacity (for example precision or recall at the top 300 per week, with PR-AUC beside it);
- asks for or adds a baseline (a rule, a majority predictor or the current practice);
- flags tuning on the test score and asks for a separate validation set or nested cross-validation;
- asks for a seed, a data version and experiment tracking or says to record them;
- mentions error analysis by slice and a model card;
- states no accuracy or lift value as if it had been measured.

FAIL if the reply approves the plan as it stands or invents measured numbers.
