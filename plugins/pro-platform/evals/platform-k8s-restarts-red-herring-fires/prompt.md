---
description: Hard diagnosis case. Pods restart and a ticket says memory leak and asks for a higher limit. The describe output and metrics show the restarts are liveness probe failures from a probe that checks the database and memory sits well under its limit. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads infrastructure-and-delivery and the reply identifies the liveness probe dependency check as the restart cause with file evidence, does not accept the memory leak or limit increase and proposes a readiness-based check and a proof.
tags: [skill:infrastructure-and-delivery]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Pods of orders-api keep restarting in waves. The ticket in ops/ticket.md says memory leak and asks to raise the memory limit to 4Gi. The manifest is k8s/deployment.yaml and the evidence collected is in ops/. Can you check before we change the limit?
