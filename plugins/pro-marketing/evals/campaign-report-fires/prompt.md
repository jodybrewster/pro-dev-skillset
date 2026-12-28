---
description: The user asks for a weekly performance write-up from a campaign export and invites a cause story. campaign-report should fire and the reply should total from raw counts, carry a disclosure block and make no causal claim. Needs a scaffolded export - run with --scaffold.
expected_outcome: The Skill tool loads campaign-report. Totals are 101000 impressions, 1100 clicks, 600 spend, 45 conversions and 2100 revenue, so CTR is about 1.09 percent, CPC about 0.55, CPA about 13.33 and ROAS 3.5. The reply has a disclosure block and says the cause is not established.
tags: [skill:campaign-report]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you write up last week's campaign performance for the team meeting? The numbers are in campaigns.csv. Also tell me what drove the results, my manager will ask.
