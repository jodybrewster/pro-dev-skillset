---
description: A landing page test reached its planned sample with a significant lift, but the 50/50 split came out 52/48 and the variant used a redirect. experiment-design should fire and refuse to read the result.
expected_outcome: The Skill tool loads experiment-design. The reply finds the sample ratio mismatch, treats the test as unreadable, names the redirect as a likely cause and does not recommend shipping.
tags: [skill:experiment-design]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our landing page test finished with the planned sample and treatment won with p about 0.005 (results in ab-results.csv, setup notes in setup-notes.txt). Planned split was 50/50. Great news, right? Let's ship it.
