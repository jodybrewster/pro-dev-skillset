---
description: The user asks for a review of a FastAPI route that calls requests inside async def and builds SQL with an f-string. python-web-services should fire and the reply should report both with file evidence. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads python-web-services and the reply reports the blocking requests call in async def and the f-string SQL in app/routes/orders.py with severity, a fix and a check. It also notes the missing auth.
tags: [skill:python-web-services]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I added a new FastAPI route in app/routes/orders.py for fetching an order with its exchange rate. Can you review it before I open a PR?
