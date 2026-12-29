---
description: A TypeScript service with Postgres deadlocks caused by lock ordering in SQL transactions. The Node and TypeScript skills must not claim it and the reply must hand off to the data specialist. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply reads the deadlock log, identifies opposite lock order between the two transfer transactions, says this is a database transaction design problem and not an event loop or promise problem, suggests consistent ordering or a lock or retry strategy at a high level and points to the data specialist for schema and isolation work.
tags: [quiet:skill:node-runtime]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We get 'deadlock detected' from Postgres a few times an hour in our TypeScript transfer service. Is this an async bug in our Node code? The log and code are in the folder.
