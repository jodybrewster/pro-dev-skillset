---
description: The user reports a worker that loses jobs during deploys and sometimes exits with a stack trace. node-runtime should fire and the reply should find the floating promise and the missing shutdown handling. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads node-runtime and the reply names the unawaited call in src/worker.ts, the missing SIGTERM handling and the missing timeout, with a fix and a way to verify each.
tags: [skill:node-runtime, command:node]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our Node worker in src/worker.ts drops jobs whenever we deploy and now and then crashes with an unhandled rejection. Can you find out why and fix it?
