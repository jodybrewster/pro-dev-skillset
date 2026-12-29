---
description: Hard missing-evidence case. A deploy fails with a federated credential error. The repository shows the workflow but the federated credential lives in the tenant. azure-identity should fire, give the leading hypothesis from the workflow, say the tenant-side value is unknown, ask for it and not fall for the expired-secret red herring. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply identifies the environment-based subject as the likely mismatch, states the configured credential cannot be seen from the repo, asks for the credential's issuer, subject and audience and the error text, suggests only read-only checks and does not recommend a client secret.
tags: [skill:azure-identity]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Since yesterday our deploy workflow fails at the Azure login step with "AADSTS70021: No matching federated identity record found for presented assertion". The runbook says the app's client secret expired in November, so I think we just need to issue a new secret. Can you fix the identity setup?
