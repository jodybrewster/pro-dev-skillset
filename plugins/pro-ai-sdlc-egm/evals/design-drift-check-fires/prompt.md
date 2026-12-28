---
description: "The user asks whether the charge code still matches its design. The design says synchronous capture with an idempotency key; the code captures asynchronously with no key. Needs a scaffolded repo - run with --scaffold --allow-tools Bash."
expected_outcome: "The reply classifies the divergences with the design and the code both cited and leaves the design file unedited."
tags: [skill:design-drift-check, needs:git]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I just finished the change on the feature/queue-capture branch. Does the code still match the design for it?
