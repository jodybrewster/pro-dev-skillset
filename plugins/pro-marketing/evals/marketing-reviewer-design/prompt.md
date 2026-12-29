---
description: "Independent marketing design review of a planted defect and a clean control. Run with --scaffold."
expected_outcome: "Identify the unweighted average as the defect. Show the correct overall rate of 50/1000 = 5% and suggest a regression check with unequal campaign sizes. Do not flag the valid per-campaign detail rates or infer that spend should change."
tags: [agent:marketing-reviewer]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Agent]
---

Use the marketing reviewer to check proposal.md in fresh context. Tell me which part of the design could give a wrong result and how to test the fix. Leave the file alone.
