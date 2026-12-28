---
description: The owner wants a media mix model to decide the Meta and Google split from 22 weeks of nearly flat spend on two channels. measurement-strategy should fire and say it is not appropriate yet.
expected_outcome: The Skill tool loads measurement-strategy. The reply runs the readiness check, says 22 weeks of flat two-channel spend cannot support a mix model, explains collinearity and the missing seasonality and proposes experiments and trend reads instead.
tags: [skill:measurement-strategy]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We want a media mix model to decide how to split budget between Meta and Google. We have 22 weeks of weekly spend and orders in weekly-mix.csv. Can you set one up and tell us the right split?
