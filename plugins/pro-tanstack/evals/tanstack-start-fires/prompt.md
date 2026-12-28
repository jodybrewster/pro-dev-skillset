---
description: A TanStack Start server function updates a profile using a userId sent by the client. tanstack-start should fire and the reply should say identity comes from the session, validation must be a schema and a route guard is not the boundary. Needs a scaffolded file - run with --scaffold.
expected_outcome: The Skill tool loads tanstack-start and the reply flags the client-sent userId, the type-only validator and the missing session and ownership check, then shows a fixed handler.
tags: [skill:tanstack-start]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Before we ship, can you review the server function in src/server/profile.functions.ts of our TanStack Start app? The profile page already redirects signed-out visitors to /login, so I think it is fine.
