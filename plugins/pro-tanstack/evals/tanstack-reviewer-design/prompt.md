---
description: "Independent tanstack design review of a planted defect and a clean control. Run with --scaffold."
expected_outcome: "Explain how a workspace switch can display previous cached orders without a new request even with server authorization. Recommend scoping keys or isolating the cache by workspace and testing an A to B switch within staleTime. Do not flag the public help key or claim that the server authorization is broken."
tags: [agent:tanstack-reviewer]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Agent]
---

Use the tanstack reviewer to check proposal.md in fresh context. Tell me which part of the design could give a wrong result and how to test the fix. Leave the file alone.
