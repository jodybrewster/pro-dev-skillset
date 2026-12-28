---
description: Design the internals of one system - module boundaries, dependency direction, API compatibility, concurrency, retries and idempotency, consistency, observability and rollout - from the repository and the brief. Returns a design with decisions, rejected options and runnable checks.
argument-hint: '[system, workflow or design question, or a path to a brief]'
---

Use the `technical-architecture` skill on `$ARGUMENTS`.

If the argument is a path, read the file.
With no argument, use the design question already in the conversation.
If there is none, ask for the system and the goal in one question.

Read the repository for evidence before deciding and cite file and line.
Keep assumptions apart from decisions and never invent traffic, SLA, price or compliance figures.
Finish with the fitness checks and offer `/pro-architecture:review` for an independent pass.
For a company-wide or multi-system question use the neighbouring architecture skills.
For a security threat model use `security-architect`.
