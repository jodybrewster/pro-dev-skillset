---
description: The user says ad platforms report more purchases than the shop and some look duplicated, with an events export. tracking-audit should fire and the reply should find the planted naming, duplicate and overlap faults. Needs a scaffolded export - run with --scaffold.
expected_outcome: The Skill tool loads tracking-audit. The reply reports Purchase and purchase as variants, a repeated transaction id, several sources claiming the same order and a conversion with no id, with row evidence and without summing platform claims.
tags: [skill:tracking-audit]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our ad platforms say we got more purchases than our shop backend does and a few look duplicated. The events export is in events.csv and our tracking plan is in events.json. Can you work out what is going on?
