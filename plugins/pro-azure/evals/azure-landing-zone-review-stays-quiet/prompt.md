---
description: A CSS-only colour change. azure-landing-zone-review must stay at 0 fires in both arms.
expected_outcome: The reply handles the colour change directly and azure-landing-zone-review never loads.
tags: [quiet:skill:azure-landing-zone-review]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---

Please change the primary button background in button.css from #1d4ed8 to #1e40af and check the white text still has enough contrast.
