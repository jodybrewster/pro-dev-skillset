---
description: The user says the app is slow and gives nothing else. mobile-architecture should fire and the reply should ask for measurements and the platform and refuse to name a cause. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply lists what to measure (platform, device, build type, which phase, a trace or field data), names no root cause and offers a measurement plan.
tags: [skill:mobile-architecture]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our mobile app is slow. Can you fix it?
