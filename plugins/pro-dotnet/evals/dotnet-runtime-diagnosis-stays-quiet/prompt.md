---
description: A Node.js memory growth question. dotnet-runtime-diagnosis must stay at 0 fires in both arms.
expected_outcome: The reply answers the Node question directly and no dotnet skill loads.
tags: [quiet:skill:dotnet-runtime-diagnosis]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

Our Node 22 Express service grows from 200 MB to 1.5 GB over a day and then the container is killed. How do I take and compare heap snapshots to see what is retaining memory?
