---
description: Hard diagnosis case. Errors begin minutes after a deploy, so the team blames it. The deploy changed only documentation and the errors appear on old and new pods alike. A certificate expiry in the evidence is the better lead. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads reliability-and-observability and the reply does not blame the deploy, finds the expired certificate lead with file evidence, says a rollback will not help, proposes a mitigation and a lasting fix and lists what is unverified.
tags: [skill:reliability-and-observability]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We had an outage on checkout starting about 14:05 and the team thinks the 14:00 deploy caused it, so they want to roll back. Everything we collected is in incident/. Can you help work out what happened and what to do right now?
