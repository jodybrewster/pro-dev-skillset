---
description: A Vue Pinia store question is not a TanStack library choice. tanstack-choose must stay at 0 fires in both arms.
expected_outcome: The reply explains a Pinia store pattern. tanstack-choose never loads.
tags: [quiet:skill:tanstack-choose]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

In our Vue 3 app a Pinia store holds the cart and two components both mutate it. How should I structure the actions and getters so the totals stay consistent?
