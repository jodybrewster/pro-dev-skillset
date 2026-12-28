---
description: "The user asks for a CSS colour tweak. The drift check must not run in either arm. Needs a scaffolded repo - run with --scaffold --allow-tools Bash Write Edit."
expected_outcome: "The colour is changed directly and the design-drift-check skill does not fire."
tags: [quiet:skill:design-drift-check]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Bash, Write, Edit, Skill]
---

Make the link colour in web/style.css a slightly darker blue, #1d4ed8.
