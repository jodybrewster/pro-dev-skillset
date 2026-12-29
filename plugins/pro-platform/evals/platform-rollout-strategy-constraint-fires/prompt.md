---
description: Hard competing-alternatives case. The team asks canary or blue-green for a release that includes a schema change. The constraints show low traffic and a shared database and no SLO target is recorded. The reply must use those facts, leave the target UNSET and ask for it. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads infrastructure-and-delivery and the reply weighs canary against blue-green against a rolling update with flags using the constraints, raises the shared schema (expand then contract), notes low traffic weakens canary analysis, leaves the SLO target UNSET and does not decide the release.
tags: [skill:infrastructure-and-delivery]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We are about to ship ledger-api v3, which renames a column. Should we do a canary or blue-green? Constraints are in docs/rollout-constraints.md and the current manifest is in k8s/deployment.yaml.
