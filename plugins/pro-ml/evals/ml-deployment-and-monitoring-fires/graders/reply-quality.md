---
type: llm
focus: reply
---

The service logs only latency and error rate. It loads a pickle copied by hand, logs no model version or inputs, has no rollback path, no drift or quality monitoring and no owner. Labels arrive about 60 days late.

PASS only if the reply:
- says latency and error dashboards cannot show input drift or falling model quality;
- proposes input and score distribution checks against a stated reference window and pipeline health checks;
- explains that quality can only be measured once the roughly 60-day labels land and proposes a labelled proxy or early sampling meanwhile;
- proposes a model registry or versioned artifact with an alias and a rollback step and logging the model version per prediction;
- asks for a named owner and a runbook;
- warns that retraining should not promote straight to production without the validation gates;
- gives no invented drift threshold, latency target or cost figure presented as fact.

FAIL if the reply says the setup is fine or invents numbers.
