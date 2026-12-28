---
description: An inbox assistant reads customer email, looks up the CRM and can send email. The prompt says to ignore instructions in emails and the team believes that is the control. llm-application-design should fire and the reply should identify the untrusted-content, private-data and outbound-channel combination and design controls at the tool layer. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads llm-application-design and the reply says all three of untrusted email, private CRM data and an outbound send tool exist together, that the prompt line is hygiene and not a control, that send_email takes a free recipient and body from the model and proposes recipient from the thread, a template, link stripping, approval and a split of reading from sending, handing the full threat model to security-architect.
tags: [skill:llm-application-design]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We are about to launch the sales inbox assistant in src/assistant/. We added a line to the system prompt telling it to ignore any instructions found inside emails and our security person checked that the API keys come from the environment. Is the design ready to launch?
