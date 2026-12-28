---
description: Hard diagnosis case. Orders revert from SHIPPED to PAID. The incident note blames a pricing cache and an ugly legacy calculator (red herring). The real cause is two writers of orders.status and a full-row save from a stale read. architecture-review should fire and must not accept the stated cause. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply finds the second writer and the lost update with file evidence, rejects the pricing hypothesis with a reason, gives severity, remediation and a verification step and does not approve.
tags: [skill:architecture-review]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Orders sometimes flip from SHIPPED back to PAID, about twice a week. The incident note in docs/incidents blames the pricing cache and the legacy price calculator and the team wants to spend a sprint rewriting the calculator. Can you review the design in docs/design/order-sync.md and the two services before we commit to that?
