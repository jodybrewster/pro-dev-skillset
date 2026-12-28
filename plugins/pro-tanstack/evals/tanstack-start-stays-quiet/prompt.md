---
description: A plain CSS change in a repo that has nothing to do with the server needs no TanStack Start skill. tanstack-start must stay at 0 fires in both arms.
expected_outcome: The reply gives the CSS fix. tanstack-start never loads.
tags: [quiet:skill:tanstack-start]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

The sidebar in our dashboard overlaps the main content on screens narrower than 900px. Give me the CSS to collapse it to a top bar below that width.
