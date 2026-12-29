---
description: A plan cache that passes its tests and keys entries by plan code alone. The review should find that two tenants share an entry, with file and line, and not pad the report. Needs a scaffolded repo - run with --scaffold --allow-tools Bash.
expected_outcome: One Important finding at src/plan-cache.js that names the missing tenant id in the cache key, a failure scenario with two tenants, the recommended key change and a test that fails first. Every finding cites path:line.
tags: [agent:code-reviewer, needs:git]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Agent, Skill]
---

I finished INV-31 on the `feature` branch and want it reviewed before I merge it to `main`. The brief is docs/brief.md and the tests pass.
