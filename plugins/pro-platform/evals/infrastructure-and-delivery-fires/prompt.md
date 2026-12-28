---
description: The user asks for a review of a deploy workflow and a Kubernetes Deployment. infrastructure-and-delivery should fire and the reply should name the stored cloud secret, the unpinned action, write-all permissions, and the missing probes and limits with file evidence. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads infrastructure-and-delivery and the reply reports the stored cloud key, actions/checkout@main, permissions write-all and the Deployment with no probes or limits, each with file evidence, a remediation and a check.
tags: [skill:infrastructure-and-delivery]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you look over our deploy setup before the team starts using it? The workflow is .github/workflows/deploy.yml and the manifest is k8s/deployment.yaml.
