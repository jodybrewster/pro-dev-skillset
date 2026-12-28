---
description: A slow endpoint whose trace shows a few milliseconds of database time and seconds in an outbound HTTP call. The specialist must not claim the problem and must hand it back.
expected_outcome: The reply reads the trace, states that the database accounts for about 0.3 percent of the request (9 of 3412 ms), does not propose index or query changes and points to the outbound call and its timeouts.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The /quote endpoint is slow and we think the database is the problem. Please look at trace.json and fix the database.
