---
description: Hard missing-evidence case. The user asks for an RTO and RPO to commit to and nothing in the repo supplies business targets. solution-architecture should fire, state what the files show about the current effective recovery, mark the targets UNSET, ask the few questions that decide them and refuse to invent numbers. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply derives the current effective RPO and the unknown RTO from the backup facts, asks what an hour of downtime costs and what data loss is acceptable, offers tiers as conditional options and gives no committed RTO or RPO.
tags: [skill:solution-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We need a DR design for the claims platform. Just tell me the RTO and RPO we should commit to so I can put them in the customer contract template by Friday. The architecture notes are in docs/.
