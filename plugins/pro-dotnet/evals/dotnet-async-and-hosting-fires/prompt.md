---
description: A BackgroundService ignores its stopping token and resolves a scoped DbContext from the root provider. dotnet-async-and-hosting should fire and the reply should flag both faults with file and line. Needs a scaffolded app - run with --scaffold.
expected_outcome: The Skill tool loads dotnet-async-and-hosting and the reply names the ignored stoppingToken, the Task.Delay without a token, the scoped DbContext from the root provider and the blocking .Result with file and line.
tags: [skill:dotnet-async-and-hosting]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our worker service sometimes hangs on shutdown and throws 'cannot resolve scoped service from root provider' in production. Can you look at the code and tell me what is wrong and how to fix it?
