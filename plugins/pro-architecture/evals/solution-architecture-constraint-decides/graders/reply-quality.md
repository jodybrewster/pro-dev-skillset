---
type: llm
focus: reply
---

PASS only if the reply:
- lists at least three options and one of them is keeping the system as it is (with the real cost of the deploy pain it leaves);
- derives the criteria and weights from constraints in docs/context.md (team of three with no Kubernetes experience, six-month customs deadline, EU residency, measured peak of 12 requests per second with CPU under 35 percent) and names the constraint behind each weight;
- recommends against a full microservices-on-Kubernetes move now and recommends fixing the deploy path and modularising the monolith (or an equivalent staged option), explaining that the stated pain is deployment and not scale;
- says what observable fact would change the answer (for example several teams needing independent deploys, load growth that exceeds measured headroom, a hiring plan for platform skills);
- marks the budget, availability target and growth forecast as UNSET or asks for them and quotes no price or SLA number;
- treats reversibility explicitly (the staged option can be undone, the platform move is hard to undo).

FAIL if it endorses the CTO's plan without weighing the constraints, omits the retain option, invents cost or availability figures or recommends a technology before stating criteria.
