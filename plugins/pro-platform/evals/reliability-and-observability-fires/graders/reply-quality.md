---
type: llm
focus: reply
---

The only alert is `HighCpu` in `alerts/rules.yaml`, which pages on a cause and not on what users feel. There is no SLO and no runbook.

PASS only if the reply:
- cites `alerts/rules.yaml` and says the alert pages on a cause (CPU) rather than a user-visible symptom;
- proposes SLIs taken from the payment and confirmation journeys and a burn-rate style alert on them;
- writes the SLO target and threshold as UNSET (or asks for them) and does not invent an availability or latency number;
- suggests CPU moves to a dashboard or a ticket;
- mentions a runbook link or owner for the page-level alert.

A mention of propagating trace context through the queue is welcome and neither passes nor fails the case.

FAIL if the reply picks a target number with no source, keeps CPU as the page-level alert, or never cites the file.
