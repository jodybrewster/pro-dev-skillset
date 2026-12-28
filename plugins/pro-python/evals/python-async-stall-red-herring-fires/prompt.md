---
description: Hard diagnosis case. A FastAPI service has p99 spikes. The notes blame the GIL and ask for a process pool, but a pasted py-spy dump shows a blocking requests call inside an async def. The reply must find the blocking call and must not adopt the GIL theory. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-workers-and-operations and the reply names the blocking requests call inside the coroutine as the cause with file evidence, rejects the GIL or process pool theory on the evidence given and states what it could not verify.
tags: [skill:python-workers-and-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our receipts service has latency spikes every few minutes that hit every endpoint, not just receipts. Notes are in notes/incident.md and the code is in app/. A teammate wants to rewrite it with a process pool because of the GIL. What do you think is going on and what should we do first?
