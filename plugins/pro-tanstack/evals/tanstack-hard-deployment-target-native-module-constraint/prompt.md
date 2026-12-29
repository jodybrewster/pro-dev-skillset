---
description: A deployment target decision where the app needs a native image library and a TCP database pool and the team prefers an edge host. tanstack-start should fire and recommend a Node server target on the constraints without stating prices or limits. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply decides from the stated constraints (native module and TCP pool rule out a Workers-style runtime), recommends a Node or container target or says the edge preference needs a change to the image step, keeps secrets and env per request, avoids prices and service levels and asks about unknowns.
tags: [skill:tanstack-start]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We are deploying our TanStack Start app and the platform team likes edge workers. The facts are in the folder. Which deployment target should we pick and what do we do about the parts that do not fit?
