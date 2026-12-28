---
description: The user starts a new Vite React dashboard and asks which TanStack libraries they need without naming a skill. tanstack-choose should fire and the reply should recommend per problem and say when a library is not needed.
expected_outcome: The Skill tool loads tanstack-choose and the reply maps problems to libraries, rejects at least one library for this project with a reason and does not recommend the whole suite.
tags: [skill:tanstack-choose]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

I am starting a new React dashboard on Vite. It has about six API endpoints, one sortable table of up to 300 rows, a settings form with four fields and no server of our own yet. Which TanStack libraries should I pull in, if any?
