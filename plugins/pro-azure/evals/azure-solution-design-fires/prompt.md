---
description: The user asks which Azure compute and messaging services to use for an order service that must not process an order twice. azure-solution-design should fire and the reply should compare options, address duplicate handling and label its assumptions. No scaffold needed.
expected_outcome: The Skill tool loads azure-solution-design and the reply compares at least two compute and two messaging options, includes keeping the current setup, explains at-least-once delivery with idempotent handling or duplicate detection and labels cost figures as assumptions.
tags: [skill:azure-solution-design]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

We are moving our order service to Azure. It takes about 50 orders a minute, peaks at 400 in sales weeks and must never charge or ship an order twice. Which Azure compute and messaging services should we use, and how do we handle duplicates?
