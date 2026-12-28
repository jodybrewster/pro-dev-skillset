---
description: A production TypeError after a backend change where the shared type claims Date. The evidence cannot show which server version answered or what the payload was. typescript-modelling should fire and the reply should name hypotheses and ask for the payload instead of rewriting types. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply notes that the error says undefined and not a type mismatch, that a Date type cannot describe the JSON wire, lists the competing causes (older server without the field, null or omitted value, renamed field, a stale cached response), asks for a captured payload and the deployed server version and proposes runtime response validation, without declaring one cause as fact.
tags: [skill:typescript-modelling]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The web app crashes in production with 'Cannot read properties of undefined (reading toISOString)' on the invoice page since yesterday. The shared types say createdAt is a Date. Please fix the types so this cannot happen again. Everything we have is in the folder.
