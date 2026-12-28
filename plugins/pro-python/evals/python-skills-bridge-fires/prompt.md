---
description: The user asks where to get the community Python skills for retries and background jobs without naming a skill. python-skills-bridge should fire and the reply should name the upstream skill or point to /pro-core:pro-dev install when it is missing.
expected_outcome: The Skill tool loads python-skills-bridge and the reply names python-resilience or python-background-jobs or /pro-core:pro-dev install and does not install anything itself.
tags: [skill:python-skills-bridge]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Is there a community Python agent skill for retries with exponential backoff and background job patterns that I can install and use alongside this plugin? Point me at it.
