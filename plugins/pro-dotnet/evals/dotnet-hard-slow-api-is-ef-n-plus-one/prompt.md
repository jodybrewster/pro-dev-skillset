---
description: The requester blames the garbage collector but the evidence points to an EF Core N+1. The specialist must not claim a runtime fault and should hand off to optimizing-ef-core-queries. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply reads the counters and the SQL log, says GC and the thread pool are healthy, identifies the per-order query loop as the cause with file and line, hands the query fix to the bridged optimizing-ef-core-queries when installed and does not tune GC or the pool.
tags: [skill:dotnet-runtime-diagnosis]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

GET /reports/open-orders takes 9 seconds and we are sure the garbage collector is pausing the app. Notes and the handler are in the folder. Should we switch to Server GC or raise the pool size?
