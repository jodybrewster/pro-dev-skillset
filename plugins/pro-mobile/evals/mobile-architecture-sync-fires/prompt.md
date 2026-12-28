---
description: The user asks whether an offline queue is safe. mobile-architecture should fire and the reply should name the missing idempotency keys on replayed POSTs. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply reports duplicate creation on retry after a timeout in src/sync/queue.ts with a remediation (a stable client-generated key) and a verification step.
tags: [skill:mobile-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our drivers work offline and src/sync/queue.ts replays their deliveries when the signal returns. Is that design safe?
