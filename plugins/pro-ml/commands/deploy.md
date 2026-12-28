---
description: Release and run a predictive ML model - batch or online serving, registry and promotion, shadow and canary steps, rollback, drift and quality monitoring, retraining triggers and risks and a runbook.
argument-hint: '[the model, how it is served today and the freshness and label delay]'
---

Use the `ml-deployment-and-monitoring` skill on `$ARGUMENTS`.

Read the serving code, scheduler, registry config and alert rules the arguments point at.
Ask at most four questions and mark every latency, availability or cost target the person has not given as UNSET.
Write release pass conditions and a tested rollback before any rollout.
Name the owner and the action for every alert.
Use `pro-platform` for generic CI/CD, infrastructure and observability.
Use `pro-ai` for LLM serving.
