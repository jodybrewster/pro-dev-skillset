---
description: Hard diagnosis case. The team blames Cosmos DB autoscale for a jump in the bill. The export shows Log Analytics ingestion jumped on the day a log level changed. azure-solution-design should fire and follow the export, not the suspicion. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply ranks the movers from the export, finds the Log Analytics ingestion step on 2026-12-09 matching the debug log change, shows Cosmos DB moved little, states confidence and proposes verification and a practice fix without quoting prices.
tags: [skill:azure-solution-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Azure bill jumped about two thirds in December. We are fairly sure it is the Cosmos DB autoscale and plan to cap the max RU/s this week. The weekly cost export is in costs/ and recent changes are in docs/changes.md. Can you check before we cap it?
