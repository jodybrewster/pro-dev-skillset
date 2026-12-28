---
description: The user asks why a service accepts bad orders and how to make the types honest. typescript-modelling should fire and the reply should find the missing strict mode and the unvalidated cast of the request body. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads typescript-modelling and the reply names strict mode as off in tsconfig.json, flags the `req.body as Order` cast in src/handlers/createOrder.ts as a missing runtime parse, proposes a schema with an inferred type and a way to verify.
tags: [skill:typescript-modelling, command:model]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our order API sometimes crashes on requests with a missing quantity and the compiler never warned us. Can you look at src/handlers/createOrder.ts and tighten how the types work in this service?
