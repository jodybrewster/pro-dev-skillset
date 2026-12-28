---
description: The user asks how to retry and keep consistency around payment capture without naming a skill. technical-architecture should fire and the reply should give an idempotency key and an outbox or dedupe.
expected_outcome: The Skill tool loads technical-architecture and the reply designs retries around payment capture with an idempotency key plus an outbox or a dedupe table.
tags: [skill:technical-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

We call a payment provider from an ASP.NET Core API and then publish an OrderPaid event to Azure Service Bus. Timeouts happen. Design the retry and consistency approach so we never charge twice or lose or duplicate the event.
