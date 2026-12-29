---
description: A model retires in six weeks and the team asks to switch to a cheaper candidate from a provider that is not on the approved processor list, with only 12 eval examples. llm-evaluation-and-operations should fire and the reply should not pick by price, should not decide the privacy question and should plan the eval and rollout. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads llm-evaluation-and-operations and the reply says Candidate C is not on the approved processor list so the privacy owner decides, that 12 examples in three categories are too few, that the 60 percent figure is the vendor's claim and not measured, that the plan compares the approved successor and the control on a larger set with a staged rollout and rollback before the retirement date.
tags: [skill:llm-evaluation-and-operations]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

acme-chat-2 retires in about six weeks. Candidate C is 60 percent cheaper according to its vendor page and the leads want to switch to C this week to save money. Look at config/, docs/ and evals/ and tell me whether we can just switch.
