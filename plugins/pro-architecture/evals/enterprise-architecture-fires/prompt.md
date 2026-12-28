---
description: The user asks what to do about overlapping customer systems across business units without naming a skill. enterprise-architecture should fire and the reply should map capabilities to systems. Needs a scaffolded estate - run with --scaffold.
expected_outcome: The Skill tool loads enterprise-architecture and the reply maps the customer master capability to three systems, cites the inventory, notes what is not visible and invents no costs.
tags: [skill:enterprise-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We have three business units and each seems to run its own customer system. The inventory is in estate/. What should we do about it? I need something I can take to the leadership team.
