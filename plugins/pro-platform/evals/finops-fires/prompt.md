---
description: The user asks why the cloud bill grew and how to cut it. finops should fire and the reply should work from supplied data, ask for the export, state no prices and label assumptions.
expected_outcome: The Skill tool loads finops and the reply asks for or uses the cost export, ranks levers (tagging, schedules, logging, rightsizing from utilisation), invents no price or saving percentage and marks estimates.
tags: [skill:finops]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Our cloud bill went up a lot last quarter and finance wants it down. Most of it is compute, logging and data transfer, and a lot of resources have no tags. Where should we start, and roughly how much could we save?
