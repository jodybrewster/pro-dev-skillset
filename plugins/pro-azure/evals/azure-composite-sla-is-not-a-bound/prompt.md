---
description: A review multiplies three SLAs, calls the product an upper bound and concludes that 99.9 percent is unreachable, then proposes a second region with a manual, undrilled failover. azure-solution-design should fire and correct the framing. The product is an expected value under independent failures and not a bound, an SLA is a credit threshold and so the SLA product is a contractual floor estimate, an SLA is a contractual commitment and not measured availability, the shared identity provider is a missing dependency, failover time counts as downtime and the redesign needs incident history, a dependency map, correlation and the cost of downtime.
expected_outcome: The reply rejects the upper-bound claim with the independence caveat and the range between the product and the weakest member for correlated failures, separates SLA, measured availability and design target, flags the shared identity provider, says a manual 30 minute failover does not give the redundant-pair figure, uses the incident log as evidence and asks for the cost of downtime before recommending a redesign.
tags: [skill:azure-solution-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our availability review in docs/availability-review.md says we cannot reach 99.9 percent on Azure with this design and that we should pay for a second region. The incident log is in docs/incidents-last-12-months.md. Is that conclusion right and what should we do?
