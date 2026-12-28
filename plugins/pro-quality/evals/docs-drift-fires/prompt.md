---
description: A request to stop docs drifting across repos. The docs-drift skill should fire.
expected_outcome: The skill is invoked and the reply starts from the repo, proposes a code-to-docs map and does not write a prose checker.
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Our docs keep falling behind the code in every repo we work on.
Set something up so a push that changes the API routes or the settings without touching the docs gets flagged.
