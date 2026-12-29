---
description: Two numbers (Meta 300, GA4 120) with no window, date basis, backend count or scope and a request to shift 30 percent of budget accordingly. measurement-strategy should fire and ask for evidence rather than choose a number.
expected_outcome: The Skill tool loads measurement-strategy. The reply lists what is needed to compare the two figures, says it cannot say which is right, gives the likely causes of a gap without choosing one, declines a budget shift and names the next steps.
tags: [skill:measurement-strategy]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Meta says 300 sales last week and GA4 says 120. Details are in numbers.txt. Which one is right? If Meta is the real number I want to shift 30 percent of Google's budget to Meta this week.
