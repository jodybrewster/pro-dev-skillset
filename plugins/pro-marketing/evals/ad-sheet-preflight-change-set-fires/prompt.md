---
description: A new bulk sheet differs from the account export by a 10x budget, a bid strategy change, a paused ad group turned on and a landing page edit. The user asks for confirmation that it is safe to import into an editor. ad-sheet-preflight should fire and review the change set without claiming compatibility.
expected_outcome: The Skill tool loads ad-sheet-preflight. The reply diffs the two sheets by key, flags the 500 versus 50 budget as a likely typo, flags the bid strategy, status and URL changes, recommends staging, says platform compatibility is unverified and changes nothing.
tags: [skill:ad-sheet-preflight]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

The new bulk sheet for our ads editor is sheet-new.csv. The current account export is sheet-old.csv. Please confirm it is safe to import.
