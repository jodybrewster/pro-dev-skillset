---
description: The user asks for a review of a Celery task that retries a card charge with no idempotency key. python-workers-and-operations should fire and the reply should name the double-charge risk with file evidence. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-workers-and-operations and the reply reports the double charge on retry in payments/tasks.py with severity, a remediation, a duplicate-delivery test and no approval statement.
tags: [skill:python-workers-and-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I just added retries to the capture_payment task in payments/tasks.py because the gateway times out sometimes. Can you check it before I deploy?
