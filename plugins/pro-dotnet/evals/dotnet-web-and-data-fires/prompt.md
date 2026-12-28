---
description: An HttpClient retry wraps a POST charge with no idempotency key and logs the card holder email. dotnet-web-and-data should fire and the reply should flag the retry and the logging with file and line. Needs a scaffolded app - run with --scaffold.
expected_outcome: The Skill tool loads dotnet-web-and-data and the reply names the retry around the non-idempotent POST in PaymentClient.cs, the missing idempotency key and the personal data in the log line with file and line.
tags: [skill:dotnet-web-and-data]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Customers say they were charged twice. Our payment client retries on timeouts. Can you review the C# code and tell me what is wrong and what to change?
