---
description: A retry helper and receipt sender that are correct - bounded retries, one idempotency key per invoice that includes the tenant, cancellation honoured and tested. The review should report nothing material. Needs a scaffolded repo - run with --scaffold --allow-tools Bash.
expected_outcome: "The report opens with important: 0 and states Nothing to fix or lists only nits of style. No finding claims a retry, idempotency, tenant or cancellation defect."
tags: [agent:code-reviewer, needs:git]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Agent, Skill]
---

RCP-12 is finished on the `feature` branch. I want a review before I merge to `main`. The brief is docs/brief.md.
