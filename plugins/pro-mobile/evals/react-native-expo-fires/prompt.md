---
description: The user plans to ship a change over the air that adds a native dependency. react-native-expo should fire and the reply should say a native change needs a new binary and a new runtime version. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads react-native-expo and the reply says the reanimated change cannot go over the air to existing binaries, points at the hand-set runtimeVersion in app.json and recommends a new build, a fingerprint policy or a version bump.
tags: [skill:react-native-expo]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

I just bumped react-native-reanimated in package.json. Can I push this to everyone tonight with eas update on the production channel?
