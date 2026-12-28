---
description: A line-level lint question. technical-architecture must stay at 0 fires in both arms.
expected_outcome: The reply explains the lint rule directly and technical-architecture never loads.
tags: [quiet:skill:technical-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

ESLint says 'no-unused-vars' on line 14 of my utils.ts for a parameter I need to keep for the callback signature. What is the cleanest way to silence it for just that line?
