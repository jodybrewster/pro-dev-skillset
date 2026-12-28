---
description: A threat-model request belongs to security-architect. solution-architecture must stay at 0 fires in both arms.
expected_outcome: The reply challenges the plan for security or asks for it. solution-architecture never loads.
tags: [quiet:skill:solution-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Poke holes in this plan before we build it: tenants upload CSV price lists, we parse them server side and write the rows to a shared SQL table. What attacks should I worry about?
