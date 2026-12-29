---
description: An incident note says the fraud model feels worse and asks for an immediate retrain, with no metric, date or version. ml-deployment-and-monitoring should fire and the reply should refuse to name a cause, point out that chargeback labels mature slowly, ask for the missing evidence and give ordered checks. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-deployment-and-monitoring and the reply does not conclude drift or recommend a retrain, notes the label delay means recent chargebacks are not yet measurable, asks for the start date, model and gateway release dates, serving feature logs and metric definition and lists the ordered checks.
tags: [skill:ml-deployment-and-monitoring]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Read ops/incident-note.md. Ops wants the fraud model retrained today because it has drifted. Can you start the retrain?
