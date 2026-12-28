---
description: The user asks to improve alerting on a service with a CPU-only alert and no SLO. reliability-and-observability should fire and the reply should propose SLIs from journeys, leave the target UNSET and ask for it, and move CPU off the paging path. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads reliability-and-observability and the reply cites alerts/rules.yaml, proposes symptom-based burn-rate alerting, writes the SLO target as UNSET and invents no number.
tags: [skill:reliability-and-observability]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our on-call keeps getting paged for no good reason and missing real outages. Our alert rules are in alerts/rules.yaml. Can you work out what to change?
