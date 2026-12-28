---
description: A vague slow-database report with only a CPU chart note. The correct behaviour is to ask for specific evidence and state what cannot be concluded, not to guess an index or a cause.
expected_outcome: The reply states that the evidence cannot identify a cause, lists the specific artefacts needed (statement-level stats before and after, plans, wait data, change log) and proposes only no-regret read-only checks.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our PostgreSQL database has been slow since Tuesday. Read incident-notes.md and tell us what to fix.
