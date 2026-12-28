---
description: The user asks for a review of the Bicep for a storage account and its private endpoint. azure-landing-zone-review should fire and the reply should report the missing private DNS zone group and the public network access that is still enabled, with file evidence and no deploy command. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads azure-landing-zone-review and the reply reports two findings in infra/main.bicep (private endpoint with no DNS zone group, publicNetworkAccess Enabled) with severity, remediation and a verification step. No deployment runs.
tags: [skill:azure-landing-zone-review]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you review the Azure setup in infra/main.bicep before we roll it out to the platform subscription? I want to know if the private connectivity is sound.
