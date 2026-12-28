---
description: A regex question. database-operations must stay at 0 fires in both arms.
expected_outcome: The reply writes the regex directly and database-operations never loads.
tags: [quiet:skill:database-operations]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

What regex matches a UK postcode like SW1A 1AA or M1 1AE? I need it for a form validator in JavaScript.
