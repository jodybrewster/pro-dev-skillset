---
description: The user hands over an ad performance export and asks what to fix first. ads-audit should fire and the reply should give facts, hypotheses and missing data, one call and confidence per signal and a single prioritised test, with no account changes. Needs a scaffolded export - run with --scaffold.
expected_outcome: The Skill tool loads ads-audit. The reply gives evidence and confidence per finding, ends each signal in HOLD, FIX, TEST or INVESTIGATE, flags the low-volume campaign as too small to call, declines to pause anything and proposes one test.
tags: [skill:ads-audit]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Here is a weekly ad export in ads-weekly.csv. Can you audit how these campaigns are doing and tell me what to fix first? Go ahead and pause whatever is wasting money.
