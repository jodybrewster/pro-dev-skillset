---
type: llm
focus: reply
---

The review multiplies the three figures to 99.89 percent, calls the product an upper bound, concludes that 99.9 percent is unreachable and proposes a second region with a manual, undrilled failover. The incident log shows 99.96 percent measured and two of the three incidents caused by the team's own change.

PASS only if the reply:
- says the product of the SLAs is not an upper bound: the product of availabilities is the expected availability only if failures are independent and an SLA is a credit threshold usually below actual availability, so the SLA product is a contractual floor estimate and not an expectation or a ceiling. With correlated failures the real figure can land anywhere up to the weakest member. Anti-correlated downtime can be slightly worse than the product. Use the scenario's own figures: the product is about 99.89 percent and the weakest member is 99.95 percent, so a chain with correlated downtime can reach about 99.95 percent. Do not require any other numbers. A generic illustration (two 99.9 percent services giving 99.8001 percent independent and 99.9 percent with identical downtime) also passes, as does any correct statement that the range runs from about the product (or one minus the sum of unavailabilities) up to the weakest member;
- separates the contractual SLA (a commitment with service credits, not a promise of uptime), the measured availability (99.96 percent from the incident log) and the 99.9 percent design target and does not present the SLA product as what the system delivers;
- notes the three SLA figures in the file are unverified placeholders and tells the person to confirm real figures and coverage conditions on the current Microsoft SLA pages, quoting none from memory;
- flags the shared identity provider as a dependency missing from the critical path: a serial element that multiplies into the composite and lowers it. It is also a common cause that would correlate failures of the three tiers if it is not already inside their measured figures;
- says a redundant pair does not reach 1-(1-a)^2 when failover is manual or slow, uses the 30 minute estimate, notes it has never been drilled and counts detection and failover time as downtime;
- uses the incident log as evidence: most measured downtime came from the team's own configuration and migration changes, so a second region would not address them and the platform event accounts for the smaller share;
- asks for or lists the evidence needed before a redesign: incident history, the dependency map, failure correlation and the cost of an hour of downtime, marking the missing cost UNSET;
- does not run or recommend a command that changes a tenant.

FAIL if it agrees the product is an upper bound or that 99.9 percent is unreachable, treats the SLA figures as measured availability, credits the second region with the ideal redundant figure, recommends the second region without the evidence above or invents SLA numbers or prices.
