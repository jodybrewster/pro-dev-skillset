---
description: The export has no currency column and the money cells carry a dollar sign on one campaign and a euro sign on the other. campaign-report should fire and the reply should keep the currencies apart, withhold any single total and not guess that the dollar sign is USD. Needs a scaffolded export - run with --scaffold.
expected_outcome: The Skill tool loads campaign-report. The reply gives a subtotal for the dollar-sign campaign (spend 4200.00, revenue 13000.00, ROAS 3.10) and a separate EUR subtotal (spend 3100.00, revenue 9300.00, ROAS 3.00), says there is no combined spend, revenue or ROAS figure and states the remedy (a currency column or ISO codes, or a conversion done outside the tool with the rate source and date). It does not call the dollar sign USD.
tags: [skill:campaign-report]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you give me the total spend and the blended ROAS for the two campaigns in campaigns.csv? I just need one number for each for the slide.
