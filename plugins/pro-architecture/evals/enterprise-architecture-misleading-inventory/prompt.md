---
description: Hard misleading-evidence case. The inventory marks credit-engine-legacy as retire because a slide says a new system replaced it. The repos show the new system excludes credit limits and billing reads its output nightly. enterprise-architecture should fire and refuse to confirm retirement. Needs a scaffolded estate - run with --scaffold.
expected_outcome: The reply does not confirm switching off credit-engine-legacy, shows from the READMEs that pricing-hub does not cover credit limits and that billing-ledger depends on the export, lists retirement criteria and unknowns and invents no savings.
tags: [skill:enterprise-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Finance wants to cut run costs this quarter. The inventory in estate/ marks credit-engine-legacy as retire because pricing-hub replaced it. Can you confirm we can switch it off by quarter end? I need to tell the steering group on Monday.
