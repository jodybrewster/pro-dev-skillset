---
description: An order insert that commits before the stock reservations run, with a failure test that only asserts a rejection. The review should find the partial-failure defect with file and line. Needs a scaffolded repo - run with --scaffold --allow-tools Bash.
expected_outcome: One Important finding at src/checkout.js that names the commit before the reservations, the leftover order and held stock when a later item fails and the retry that makes a second order, with the fix and a test that asserts state.
tags: [agent:code-reviewer, needs:git]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Agent, Skill]
---

CHK-58 is done on the `feature` branch. Please have it reviewed before I merge to `main`. The brief is docs/brief.md and all four tests are green.
