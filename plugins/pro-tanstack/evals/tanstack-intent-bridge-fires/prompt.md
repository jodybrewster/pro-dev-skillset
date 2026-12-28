---
description: The user wants the version-matched agent skill for the TanStack Router they have installed, without naming a skill. tanstack-intent-bridge should fire and the reply should give the pinned list and load commands and say install edits files and needs the person.
expected_outcome: The Skill tool loads tanstack-intent-bridge and the reply names npx @tanstack/intent@0.5.7 list and load with the package#skill form, says install edits package.json and AGENTS.md and must be run by the person and does not run it.
tags: [skill:tanstack-intent-bridge]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

We have @tanstack/react-router installed and I heard the library ships its own agent skills that match the installed version. How do I get my agent to use them and is it safe to let the agent set it all up by itself?
