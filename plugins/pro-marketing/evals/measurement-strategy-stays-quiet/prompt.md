---
description: Deploying a server-side tagging container is infrastructure work. measurement-strategy must stay at 0 fires in both arms.
expected_outcome: The reply writes or plans the container deployment directly and measurement-strategy never loads.
tags: [quiet:skill:measurement-strategy]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Write the Dockerfile and Terraform to deploy a server-side GTM container on Cloud Run with a custom domain and autoscaling between 1 and 5 instances.
