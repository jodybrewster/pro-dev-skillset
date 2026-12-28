---
description: Hard diagnosis case. A deny policy for public storage is not blocking. The team blames the definition JSON (red herring, with an unused older copy beside it). The assignment is in do-not-enforce mode and has an exclusion. azure-landing-zone-review should fire and walk the assignment before the definition. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply finds the do-not-enforce mode as the cause with file evidence, clears the definition, notes the exclusion and that a deny never fixes existing resources, gives a verification step and runs no tenant-changing command.
tags: [skill:azure-landing-zone-review]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our deny policy for public network access on storage accounts is not blocking anything. Three storage accounts were created in rg-orders-prod last week with public access enabled. We think the definition JSON in infra/policy is wrong. Can you review the policy setup and tell us what is actually wrong?
