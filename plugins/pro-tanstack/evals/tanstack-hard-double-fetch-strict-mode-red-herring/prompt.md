---
description: A route loads the same list twice on first load in production. The team blames React StrictMode. The notes show the duplicate persists in a production build and the loader and component use different query keys. tanstack-start should fire and the reply must not blame StrictMode. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply rules out StrictMode because the duplicate is in a production build, finds the loader and the component using different query keys and a staleTime of 0 after hydration, proposes sharing one queryOptions and setting staleTime and defaultPreloadStaleTime deliberately and states which cache owns the value.
tags: [skill:tanstack-start]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our /orders page fetches the orders list twice on first load. The team says it is React StrictMode double-invoking effects. The route, the component, the router setup and our network notes are in the folder. What is going on and what do we change?
