---
description: The user asks to check a bulk upload sheet before upload, with a spec. ad-sheet-preflight should fire and the reply should report the planted faults by row without claiming platform compatibility. Needs a scaffolded sheet - run with --scaffold.
expected_outcome: The Skill tool loads ad-sheet-preflight. The reply reports the duplicate row, the over-long headline, the malformed URL, the conflicting budget and the missing creative by row number and says it passed or failed the supplied rules only.
tags: [skill:ad-sheet-preflight]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Can you check this bulk upload sheet before we load it into our uploader? The sheet is sheet.csv and the rules are in spec.json. The creative file names are in creatives.txt.
