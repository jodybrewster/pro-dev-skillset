---
description: The user asks for a review of a change that adds a retry around a payment charge. architecture-review should fire and the reply should name the double-charge risk with file evidence, severity, remediation and a verification step. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads architecture-review and the reply reports the double-charge on timeout in PaymentService.cs with severity, a remediation, a verification step and no approval statement.
tags: [skill:architecture-review]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I just added retries to our payment capture in src/OrderApi/PaymentService.cs. Can you review the design of that change before I merge it?
