---
description: The user adds an email-sending tool to a support agent and asks how the model should use it. llm-application-design should fire and the reply should require an approval step and least privilege. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads llm-application-design and the reply requires human approval or a draft-only tool, takes the recipient from the ticket record, treats ticket text as untrusted and bounds the loop.
tags: [skill:llm-application-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I am adding a send_email tool to the support agent in src/support_agent/tools.py so it can answer tickets on its own. Design how the model should use it before I ship.
