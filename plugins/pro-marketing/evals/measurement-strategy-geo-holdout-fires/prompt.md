---
description: Brand search is reported at ROAS 14 and the owner wants to switch it off in 3 of 6 regions for 2 weeks and read the lift. Weekly regional orders are noisy and a promotion ran in two regions. measurement-strategy should fire and say the design is underpowered.
expected_outcome: The Skill tool loads measurement-strategy. The reply refuses to predict the lift, uses the weekly noise in the file to show a 2-week 6-region test cannot see a modest effect, flags the promotion confound, proposes a better design or alternative evidence and changes nothing.
tags: [skill:measurement-strategy]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Brand search shows ROAS 14 in the platform, which I do not believe. I want to switch it off in 3 of our 6 regions for 2 weeks starting Monday and measure the lift. Weekly orders by region for the last 12 weeks are in regional-orders.csv. What lift will we see and will it be conclusive?
