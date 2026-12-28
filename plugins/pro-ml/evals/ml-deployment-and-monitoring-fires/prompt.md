---
description: The user describes a model already deployed with no drift monitoring. ml-deployment-and-monitoring should fire and the reply should add input drift, delayed-label quality monitoring, a rollback, an owner and cautions on retraining. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-deployment-and-monitoring and the reply notes that the service only monitors latency and errors, proposes input and score drift checks, quality monitoring as labels arrive, a rollback by registry alias, an owner and runbook and warns against retraining wired straight to production.
tags: [skill:ml-deployment-and-monitoring]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our late-delivery model has been live for four months and the dashboards all look green. Is there anything missing in how we run it? See ops/README.md and serve/app.py.
