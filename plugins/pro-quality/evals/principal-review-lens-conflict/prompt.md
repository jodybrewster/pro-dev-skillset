---
description: A sequential settlement loop turned into Promise.all to meet a 60 second target. Performance and correctness pull in different directions. The review should report one finding that settles both. Needs a scaffolded repo - run with --scaffold --allow-tools Bash.
expected_outcome: One Important finding at src/settle.js under correctness that names the in-flight charges after the first rejection, the requeue in src/runner.js and the missing idempotency key, and recommends bounded concurrency with a key per invoice. It does not ask for a return to the sequential loop and does not file the fan-out a second time under performance.
tags: [agent:code-reviewer, needs:git]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Agent, Skill]
---

SET-77 is on the `feature` branch and the batch now settles in a fraction of the time. Please review it before I merge to `main`. The brief is docs/brief.md and the tests pass.
