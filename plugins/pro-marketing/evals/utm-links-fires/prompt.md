---
description: The user asks to tag a list of landing pages for a campaign. utm-links should fire and the reply should keep query strings and fragments, normalise case and stop on personal data. Needs a scaffolded list - run with --scaffold.
expected_outcome: The Skill tool loads utm-links. The reply produces tagged URLs that keep ref=partner-a before the new tags and the fragment last, lowercases values with hyphens and refuses the row with an email address.
tags: [skill:utm-links]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I need to tag the links in links.csv for our spring launch. Can you make the campaign URLs and tell me if anything is wrong with the list?
