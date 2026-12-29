# Sources

All pages fetched with `curl -sL` and checked 2026-12-28.
The text above is written in our own words.
Pages change, so treat each fact as dated and recheck before a release.

| Page | Used for |
| --- | --- |
| https://docs.expo.dev/eas-update/introduction/ | What EAS Update is: non-native pieces (JavaScript, styling, images) updated over the air by apps that include `expo-updates` |
| https://docs.expo.dev/eas-update/faq/ | Updates must follow App Store and Play Store rules and behaviour changes usually need review |
| https://docs.expo.dev/eas-update/runtime-versions/ | Runtime version policies including `fingerprint` and bumping the version manually when native code changes |
| https://docs.expo.dev/workflow/continuous-native-generation/ | Continuous Native Generation and `expo prebuild` |
| https://docs.expo.dev/router/introduction/ | Expo Router is a file-based router for React Native and web |
| https://reactnative.dev/blog/2024/10/23/the-new-architecture-is-here | The New Architecture is enabled by default from 0.76, an interop layer exists and it does not support custom Shadow Nodes or concurrent features |
| https://docs.expo.dev/guides/new-architecture/ | SDK 55 and later run only on the New Architecture, React Native 0.82 is the first version that runs entirely on it, Expo Doctor checks dependencies against React Native Directory |
| https://reactnative.dev/docs/hermes | Hermes is the default engine |
| https://docs.expo.dev/modules/overview/ | Expo Modules API writes modules in Kotlin and Swift |
| https://reactnative.directory/ | Directory that tracks New Architecture support of libraries (its entries change and were not read per library) |
| https://developer.apple.com/app-store/review/guidelines/ | Guideline 2.5.2 on downloading or executing code that changes features |
| https://support.google.com/googleplay/android-developer/answer/9888379 | Play policy on interpreted code loaded at run time |

## Upstream skills checked

- expo/skills (MIT, Copyright 650 Industries, Inc.), checked at commit 759923e: the `plugins/expo/skills` folder holds 23 skills including `expo-overview`, `expo-router`, `eas-update`, `eas-app-stores`, `expo-dev-client`, `expo-module` and `expo-upgrade`.
  They are bridged, not copied.
- callstackincubator/agent-skills (MIT, Copyright (c) 2026 Callstack Incubator), commit 59e9d17: bridged, not copied.

## Not confirmed

- The exact React Native version in which each Expo SDK before 55 enabled the New Architecture was not extracted.
- Whether Hermes is still the default for every platform target was taken from the Hermes page only.

## Not fetched

Pricing, plan limits and CLI flags were not taken from any page.
Check current Expo documentation for them.
