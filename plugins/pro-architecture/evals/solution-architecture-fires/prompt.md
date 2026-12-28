---
description: The user asks how to make the order workflow survive outages without naming a skill. solution-architecture should fire and the reply should offer options, name data ownership and treat RTO and RPO as unset.
expected_outcome: The Skill tool loads solution-architecture and the reply compares at least two options including keeping the current system, marks RTO and RPO as unset or asks for them and says who owns the order data.
tags: [skill:solution-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Our B2B order flow on Azure (web and mobile clients, an order API, Azure SQL and Service Bus) went down for two hours last month. Design a more resilient order workflow for us. We need to decide this quarter.
