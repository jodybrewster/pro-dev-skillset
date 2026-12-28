---
description: A SQL Server deadlock graph where two stored procedures update two tables in opposite order. A colleague proposes NOLOCK hints. database-engineering must find the lock order cycle.
expected_outcome: The reply reads the cycle from the deadlock graph, identifies opposite lock order on Reservations and Dispatches, rejects NOLOCK and proposes a consistent order and a bounded retry.
tags: [skill:database-engineering]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We get error 1205 several times a day. deadlock.xml has one captured graph. Someone suggested adding NOLOCK to everything. What is going on and what should we do?
