---
description: The user wants to ship a prompt change because an LLM judge scored it higher. There are no human labels and one run each. llm-evaluation-and-operations should fire and the reply should decline to conclude, name the missing evidence and say what to collect. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads llm-evaluation-and-operations and the reply says the judge is uncalibrated with no human labels, one run per arm gives no noise estimate, the new prompt's answers are about 40 percent longer which is a known judge bias to test and asks for labelled examples and repeat runs before deciding. It states no verdict that v2 is better or worse.
tags: [skill:llm-evaluation-and-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our judge scores prompt v2 higher than v1 on helpfulness, 7.6 against 7.1. The numbers are in reports/. We would like to ship v2 on Monday. Is that fine?
