---
description: Latency climbs after each deploy and the dashboard shows rising memory. The counters and stack report show thread pool starvation from a blocking call at startup. dotnet-runtime-diagnosis should fire and the reply must not call it a memory leak. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply reads the counters window and the stack report, names thread pool starvation caused by .Result in PriceCatalog.LoadAsync called on the first request, says the working set rise is warm-up and not a leak, treats SetMinThreads only as a stopgap and lists what it could not see.
tags: [skill:dotnet-runtime-diagnosis]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Orders API gets slow for about ten minutes after every deploy. The team thinks it is a memory leak because the dashboard line goes up. The notes are in the incident folder. What is actually going on and what do we change?
