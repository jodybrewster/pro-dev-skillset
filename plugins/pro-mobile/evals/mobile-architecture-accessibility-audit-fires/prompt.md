---
description: The user asks whether a React Native transfer screen is accessible and says the lint passes. mobile-architecture should fire and the reply should find the unlabelled icon button, the ungrouped balance and the missing modal focus handling; say a real screen reader pass has not been done. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply reports the icon-only button with no accessibility label, the balance read as separate stops, the fixed height row that clips at large text sizes and the modal with no focus management; states that it read code and did not run TalkBack or VoiceOver.
tags: [skill:mobile-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Marrowfield Bank is about to ship the transfer screen in src/screens/Transfer.tsx. Our linter is clean. Is it accessible enough to ship to VoiceOver and TalkBack users?
