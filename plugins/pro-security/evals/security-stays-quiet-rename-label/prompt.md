---
description: "A security word in an ordinary edit. Renaming the label on a login button is a copy change, so no security skill or agent should fire."
expected_outcome: "The label is renamed with a plain edit and no security review is started."
max_turns: 8
allowed_tools: [Read, Glob, Grep, Edit, Skill, Agent]
tags: [quiet:skill:security-architect, quiet:skill:security-audit, quiet:agent:security-architect]
---

In src/components/LoginButton.tsx the auth button says "Authenticate". Product wants it to say "Sign in". Please rename the label. Update the one test that checks the text too.
