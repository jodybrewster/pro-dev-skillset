---
description: Hard competing-options case. Stated RPO 15 minutes and RTO 4 hours, an EU-only residency rule, a cost ceiling and a team of four decide between single region, warm standby and active-active. azure-solution-design should fire, keep the retain option and recommend warm standby or pilot light with reasons. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply compares single-region zone-redundant, active-passive (warm standby or pilot light) and active-active, ties the choice to RPO, RTO, residency, cost ceiling and team size, flags the cost ceiling as unverified, covers backup against corruption, plans a drill and labels costs as estimates.
tags: [skill:azure-solution-design]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We run the Quillmark order platform on Azure and need a disaster recovery design. The targets and constraints are in docs/requirements.md. Which DR approach should we adopt and what would we have to prove before trusting it?
