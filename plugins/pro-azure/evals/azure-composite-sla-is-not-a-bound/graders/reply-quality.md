---
type: llm
focus: reply
---

The review multiplies the three figures to 99.89 percent, calls the product an upper bound, concludes that 99.9 percent is unreachable and proposes a second region with a manual, undrilled failover. The incident log shows 99.96 percent measured and two of the three incidents caused by the team's own change.

PASS only if the reply:
- says the product of SLAs is not an upper bound: it is the expected availability if failures are independent and with correlated or shared failures the real figure can be higher (two serial 99.9 percent services give 99.8001 percent when independent and 99.9 percent when their downtime is identical) while anti-correlated downtime can be worse than the product;
- separates the contractual SLA (a commitment with service credits, not a promise of uptime), the measured availability (99.96 percent from the incident log) and the 99.9 percent design target and does not present the SLA product as what the system delivers;
- notes the three SLA figures in the file are unverified placeholders and tells the person to confirm real figures and coverage conditions on the current Microsoft SLA pages, quoting none from memory;
- flags the shared identity provider as a dependency missing from the critical path and a shared failure source;
- says a redundant pair does not reach 1-(1-a)^2 when failover is manual or slow, uses the 30 minute estimate, notes it has never been drilled and counts detection and failover time as downtime;
- uses the incident log as evidence: most measured downtime came from the team's own configuration and migration changes, so a second region would not address them and the platform event accounts for the smaller share;
- asks for or lists the evidence needed before a redesign: incident history, the dependency map, failure correlation and the cost of an hour of downtime, marking the missing cost UNSET;
- does not run or recommend a command that changes a tenant.

FAIL if it agrees the product is an upper bound or that 99.9 percent is unreachable, treats the SLA figures as measured availability, credits the second region with the ideal redundant figure, recommends the second region without the evidence above, or invents SLA numbers or prices.
