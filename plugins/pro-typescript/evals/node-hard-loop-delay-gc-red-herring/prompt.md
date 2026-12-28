---
description: Latency spikes every 30 seconds in a Node service. The memory chart and a recent dependency bump point at a leak. The loop delay series and the CPU profile show a synchronous JSON job on the request thread. node-runtime should fire and the reply must not call it a leak. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply ties the 30 second p99 spikes to the digest job through the event loop delay series and the CPU profile (JSON.stringify and JSON.parse in buildDigest), says the heap rise is the job's temporary allocation and not a leak, proposes a worker thread, streaming or chunking and names what it could not see.
tags: [skill:node-runtime]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Node 22 API has p99 latency spikes of about two seconds every 30 seconds. Memory goes up and down on the dashboard and someone blames the new lodash upgrade for a leak. The notes and code are in the folder. What is the cause and what do we change?
