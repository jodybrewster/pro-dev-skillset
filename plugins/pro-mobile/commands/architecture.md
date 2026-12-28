---
description: Design or review the platform-neutral parts of a mobile app - offline sync, identity and secure storage, deep links, push, accessibility, performance and release readiness.
argument-hint: '[the app, the platforms and the area or diff to look at]'
---

Use the `mobile-architecture` skill on `$ARGUMENTS`.

Read the repository first and find the platforms, the local store, the HTTP client and where tokens are written.
Ask at most four questions and mark every answer you do not get as UNSET.
Walk the lenses the task needs and skip the rest.
For a diff, hand it to the `mobile-reviewer` agent for a fresh-context pass.
Compose and SwiftUI code go to `/pro-mobile:android` and `/pro-mobile:ios`.
React Native and Expo choices go to `/pro-mobile:react-native`.
