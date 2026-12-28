---
description: Hard competing-options case. The right answer depends on stated constraints (three engineers, six months, EU residency, low load). solution-architecture should fire, include the retain option, tie weights to the constraints and recommend against microservices on Kubernetes while fixing the real pain (deploys). Needs a scaffolded repo - run with --scaffold.
expected_outcome: The reply compares keep as is, improved monolith with a safer deploy path and microservices on Kubernetes, derives the weights from docs/context.md, recommends the staged option, names what would change the answer and invents no cost figure.
tags: [skill:solution-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our CTO wants us to move to microservices on Kubernetes. The constraints and current state are in docs/context.md. Give me a recommendation with options I can take to the CTO.
