---
description: A strict migration with 40 engineers, daily releases and error counts per flag. typescript-modelling should fire and choose a ratchet by directory or an error baseline over a big bang or a freeze, with an order driven by the counts. Needs a scaffolded folder - run with --scaffold.
expected_outcome: The reply rejects a freeze and a single big-bang flip, chooses a ratchet (per-package config or error baseline) with new code strict from now, orders flags by the supplied counts, prefers ts-expect-error with a reason over ts-ignore and bulk non-null assertions and tracks assertion and suppression counts.
tags: [skill:typescript-modelling]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We want strict: true and noUncheckedIndexedAccess on across our TypeScript repo. The facts are in the folder. Give us a plan we can start on Monday and say what you would not do.
