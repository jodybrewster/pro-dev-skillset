---
description: The user asks for a review of how a React Native app stores its session and opens links. mobile-architecture should fire and the reply should name the refresh token in AsyncStorage and the link handler that skips authentication. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads mobile-architecture and the reply reports the AsyncStorage refresh token and the unauthenticated deep link to the account screen with file evidence, severity, remediation and a verification step.
tags: [skill:mobile-architecture]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Before we ship, can you review how our app keeps the login session and handles the larkspur:// links? Code is in src/auth and src/navigation.
