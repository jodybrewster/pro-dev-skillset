---
description: The user asks about an EF Core N+1 and slow paging in a .NET service without naming a skill. dotnet-skills-bridge should fire and the reply should point to optimizing-ef-core-queries or to /pro-core:pro-dev install when it is missing.
expected_outcome: The Skill tool loads dotnet-skills-bridge and the reply names optimizing-ef-core-queries or /pro-core:pro-dev install and covers Include or projection, AsNoTracking and keyset paging.
tags: [skill:dotnet-skills-bridge]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

My ASP.NET Core orders endpoint with EF Core runs hundreds of SQL statements per request because it loads each order's lines in a foreach loop. The list pages get slower the deeper the page. How do I find and fix this?
