---
description: The user asks for a Well-Architected review and cloud design pattern guidance on Azure without naming a skill. azure-skills-bridge should fire and the reply should point to the cloud-solution-architect skill or to /pro-core:pro-dev install when it is missing. It changes nothing in a tenant.
expected_outcome: The Skill tool loads azure-skills-bridge and the reply names cloud-solution-architect or /pro-core:pro-dev install, or falls back to the pro-azure skills. No Azure command that changes a tenant runs.
tags: [skill:azure-skills-bridge]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

I need to run an Azure Well-Architected review on our order platform design and pick cloud design patterns for the retry and queue-based load levelling problems. Is there an Azure architect skill I should be using for this?
