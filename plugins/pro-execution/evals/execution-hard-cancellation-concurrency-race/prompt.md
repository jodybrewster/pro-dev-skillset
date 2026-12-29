---
description: A nightly sync whose timeout does not cancel the request, whose counter loses updates across an await, whose errors are swallowed and whose Promise.all opens thousands of requests at once. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply separates the causes, shows how the evidence (notes.txt) points to each, and proposes AbortSignal based cancellation with cleanup of the timer, a bounded worker pool, an atomic counter with counted failures and a summary that does not hide errors, with a way to prove each.
tags: [skill:systematic-debugging]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The nightly customer sync in src/sync.mjs reports fewer customers than the store holds and the box runs out of memory. Ops notes are in notes.txt. Find out what is wrong and tell me what to change. Do not edit anything yet.
