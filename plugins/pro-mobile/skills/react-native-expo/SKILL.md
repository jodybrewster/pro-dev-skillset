---
name: react-native-expo
description: Use for React Native and Expo decisions and reviews - "Expo or bare React Native", "Expo Router", "EAS Build", "EAS Update", "update channel", "runtime version", "can I push this over the air", "config plugin", "expo prebuild", "native module", "New Architecture", "Hermes", "FlatList is slow", "unnecessary re-renders", "Jest and React Native Testing Library", "Detox or Maestro". Not for native Compose or SwiftUI code (android-compose, ios-swiftui), offline sync, token storage, deep link security or store release readiness (mobile-architecture), or installing the upstream Expo and Callstack skills (mobile-skills-bridge). Not for React on the web or Next.js.
---

# React Native and Expo

## Overview

This skill makes the project-level choices in a React Native app: the Expo or bare decision, routing, build and update delivery, native code and testing.
Deep upstream guidance exists as installable skills (Expo's official set and Callstack's performance and upgrade set).
Route to them through `mobile-skills-bridge` when the task is inside their scope and use this skill to decide which path to take.

## When to use

- Starting a React Native project or auditing an existing one.
- Choosing Expo or bare, Expo Router or React Navigation, EAS or another build service.
- Planning updates over the air or a native build.
- Adding a native dependency or writing a native module.
- A list scrolls badly or a screen re-renders too much.
- Choosing a test stack.

## When to stay quiet

- A web React question, a Next.js route or a CSS change.
- A purely native Kotlin or Swift question.
- Offline, identity, links, push and store release design are platform-neutral and go to `mobile-architecture`.
- A one-line question such as "what is Expo" needs one line.

## Evidence collection

Read `package.json` (react-native and expo versions, dependencies with native code), `app.json` or `app.config.*`, `eas.json`, the `android/` and `ios/` folders if present, `babel.config.js`, `metro.config.js` and the test setup.
Run `git log --oneline -n 20 -- ios android` to see whether anyone edits native folders by hand.
Ask at most four questions and mark the rest UNSET:

1. Does the team need a native SDK that Expo's tooling cannot configure.
2. Who builds releases and on what hardware.
3. How fast must a JavaScript fix reach users.
4. Which platforms ship and whether a web target is wanted.

## Decision criteria

Expo or bare.
Default to Expo.
Expo with prebuild and config plugins covers most native needs and keeps `ios/` and `android/` generated, so upgrades are smaller.
Go bare when a third-party SDK needs hand-edited native project files that no config plugin can express or when an existing native app embeds React Native screens (a brownfield case).
A bare project can adopt Expo modules later.
Details: [expo-and-eas.md](expo-and-eas.md).
New Architecture status, library audit and native module options: [new-architecture-and-native-modules.md](new-architecture-and-native-modules.md).

Routing.
Expo Router (file-based, built on React Navigation) suits new apps and web targets.
React Navigation directly suits an app with an existing navigation tree that would be costly to move.
Do not mix two routers.

Builds and updates.
EAS Build produces store binaries.
EAS Update ships JavaScript and asset changes to compatible binaries.
The store rules limit what an update may change.
Read the section on OTA limits in [expo-and-eas.md](expo-and-eas.md) and check the current Apple and Google policies before you plan around updates.

Native modules.
Prefer a maintained package with a config plugin.
Write your own with the Expo Modules API when you need a few native calls.
Check that every native dependency supports the New Architecture on your React Native version before you upgrade.

Performance basics.
- Use FlatList or a faster list library with stable `keyExtractor`, `getItemLayout` where heights are fixed and memoised row components.
- Keep work off the JavaScript thread: heavy parsing, large JSON and image resizing.
- Measure re-renders with the profiler before adding `memo` or `useCallback`.
  Without evidence a change is guesswork.
- Hermes is the default engine.
  Keep it on and check that release builds are what you profile because a dev build is far slower.
- Animate with the native driver or Reanimated worklets so animation does not wait on the JavaScript thread.

Testing.
See [rn-testing.md](rn-testing.md).

## Worked example

Fictional app: Heronsgate Rail, a timetable app on Expo SDK with Expo Router.
The team asks to "push the new fare table to everyone tonight".
The fare table is a JSON asset and a JavaScript change, so EAS Update fits.
Before publishing they check three things: the update channel for production maps to the production branch, the runtime version matches the binary in the store (a fingerprint policy computes it) and the change adds no native dependency.
They publish to a preview channel first, install the preview build and then promote the same update to production.

## A difficult case

A developer upgrades `react-native-reanimated` and the update goes out over the air.
The package contains native code so the installed binaries do not have it.
With a fingerprint runtime version the new update has a new runtime version, so old binaries never receive it and the fix does not reach them.
With a hand-set runtime version that was not bumped, old binaries download JavaScript that calls a missing native module and crash on launch.
Rule: any change in native code needs a new binary and a new runtime version.
Check this before every `eas update`.

## Failure modes

- Editing `ios/` and `android/` by hand in an Expo project that regenerates them, then losing the edits on the next prebuild.
- Reusing a runtime version across binaries with different native code.
- Using an over-the-air update to change what the app does in a way the store reviewers never saw.
- Setting up a channel by memory and publishing to production by mistake.
- Optimising with `memo` everywhere and no profile.
- Testing only in the simulator and the dev client.
- Treating Expo Go as the production target.

## Verification

- A fresh `npx expo prebuild --clean` in a scratch copy builds, so native folders reproduce from config.
- `npx expo-doctor` reports no blocking issue (check the current CLI).
- The update plan names the channel, the branch, the runtime version and the binary it targets.
- A performance claim cites a profile from a release build on a real device or is labelled an estimate.

## Output

A decision with reasons, the commands to run and the checks that prove it.
For a diff, send it to the `mobile-reviewer` agent.
Run this skill through `/pro-mobile:react-native`.
Sources for the facts above are in [sources.md](sources.md).
