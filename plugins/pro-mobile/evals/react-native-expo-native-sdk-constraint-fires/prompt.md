---
description: The user must integrate a vendor card-reader SDK that needs hand-edited native project files and wants a decision on Expo or bare. react-native-expo should fire and the answer must turn on the stated constraint. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads react-native-expo and the reply ties the Expo or bare choice to the vendor SDK constraints in docs/vendor-sdk.md, says whether a config plugin can express the changes, names the cost of each path (own config plugin and prebuild versus ejecting to bare) and states what happens to EAS Update and the runtime version.
tags: [skill:react-native-expo]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

We are starting the Fenwick Pay point-of-sale app and need the Tillgate card reader SDK. Their notes are in docs/vendor-sdk.md. Should we start with Expo or go bare React Native?
