# pro-mobile capabilities

The capability map for the mobile specialist.
It is not loaded by any skill automatically.
Skills may point to it.
Statuses are about what the plugin ships, not about what a live run has shown.
Every row in the demonstrated column reads "not yet" because no live eval run is recorded for this plugin.
Static checks and lexical routing do not count as a demonstration.

## Scope

A senior mobile engineer owns the app from first screen to a release that can be stopped, on Android, iOS and cross-platform stacks.
They decide the architecture and where state lives.
They make the app work without a network and sign users in without leaking tokens.
They keep it fast, small and accessible on the cheapest device the audience owns.
They ship through store review, watch the release and diagnose what breaks in the field.
They know the platform specifics of Android Compose and iOS SwiftUI and the trade-offs of React Native and Expo.

## Core responsibilities

- Architecture and state: layers, one source of truth, unidirectional data flow, navigation.
- Offline and sync: local database, outbox, idempotency, conflicts.
- Identity and secure storage: OAuth with PKCE, token storage, biometric unlock.
- Entry points: deep links, universal links, push notifications.
- Performance and startup: start phases, jank, memory, battery and network.
- Accessibility: screen readers, text scaling, targets, contrast, motion.
- Lifecycle: configuration change, process death, background termination.
- Release engineering: signing, store review, staged rollout, kill switch, forced update.
- Crash, ANR and incident diagnosis: symbolication, cohorts and release correlation.
- Testing: unit, UI, device matrix.

## Specialist disciplines

| Discipline | Content |
|---|---|
| Android with Kotlin and Compose | ViewModel and StateFlow, coroutines, Compose state and recomposition, Room, WorkManager, Play release |
| iOS with Swift and SwiftUI | Observation, Swift concurrency, navigation, persistence, accessibility, TestFlight |
| React Native and Expo | Expo or bare, Expo Router, EAS Build and Update, runtime versions, config plugins, New Architecture, native modules |
| Cross-platform architecture | Sync, identity, links, push, release |
| Mobile quality | Performance, memory, accessibility, crash diagnosis |

## Advanced workflows

- Startup regression: measure, find the phase, fix one thing, re-measure on a release build.
- Crash spike after a release: symbolicate, cohort split, release timeline, rollout halt.
- Offline-first redesign: source of truth, outbox, idempotency keys, conflict policy, reinstall case.
- Accessibility audit with real screen readers across the main journeys.
- Process-death test on the long flows.
- React Native upgrade and New Architecture dependency audit.
- Brownfield adoption of React Native or Expo in a native app.
- Staged rollout with halt criteria and a server-side kill switch.

## Supporting tools

Android Studio profilers and system trace, Perfetto, Macrobenchmark and Baseline Profiles, Android vitals, LeakCanary or the memory profiler, Accessibility Scanner and TalkBack.
Instruments, Xcode Organizer, MetricKit, Accessibility Inspector and VoiceOver.
React Native dev tools and profiling guide, Expo Doctor, EAS Build, EAS Update and (proposed) EAS Observe.
Crash and performance SDKs chosen by the team.

## Authoritative references

- Android developer documentation: architecture, app quality (vitals, ANR, startup), accessibility, Compose.
- Apple developer documentation and Human Interface Guidelines.
- reactnative.dev and docs.expo.dev.
- WCAG 2.2 for the success criteria.
- Store policies: Apple App Store Review Guidelines and the Google Play Developer Policy Center (read the current text).
- Per-skill `sources.md` files carry the URLs and what was and was not confirmed.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Architecture and state (Android) | `android-compose` (`architecture-and-coroutines.md`, `compose-state-and-ui.md`) | shipped | `android-compose-fires` | not yet |
| Architecture and state (iOS) | `ios-swiftui` (`concurrency-and-architecture.md`, `swiftui-state-and-ui.md`) | shipped | `ios-swiftui-fires` | not yet |
| Architecture and state (cross-platform) | `mobile-architecture` | shipped | `mobile-architecture-fires` | not yet |
| Offline and sync | `mobile-architecture/offline-and-sync.md` | shipped | `mobile-architecture-sync-fires` | not yet |
| Identity and secure storage | `mobile-architecture/identity-and-secure-storage.md` | shipped | `mobile-architecture-fires` (partly) | not yet |
| Deep links and push | `mobile-architecture/deep-links-and-push.md` | shipped | none | not yet |
| Performance and startup (native) | `mobile-architecture/performance-and-startup.md` | shipped | `mobile-architecture-startup-red-herring-fires`, `mobile-architecture-slow-app-asks-fires` | not yet |
| Performance (React Native deep work) | `react-native-core` upstream row through `mobile-skills-bridge` | optional upstream | `mobile-skills-bridge-fires` | not yet |
| Memory and leaks | `mobile-architecture/performance-and-startup.md` | shipped (general method, no per-framework leak catalogue) | none | not yet |
| Accessibility audit | `mobile-architecture/accessibility-audit.md` plus per-platform notes | shipped | `mobile-architecture-accessibility-audit-fires` | not yet |
| Crash, ANR and incident diagnosis | `mobile-architecture/crash-and-incident-diagnosis.md` | shipped | `mobile-architecture-startup-red-herring-fires` (diagnosis method) | not yet |
| Release engineering and store review | `mobile-architecture/release-readiness.md`, `android-testing-and-release.md`, `ios-testing-and-release.md` | shipped | none | not yet |
| Process death and lifecycle | `mobile-architecture/lifecycle-and-process-death.md` | shipped | `mobile-architecture-process-death-fires` | not yet |
| Android Compose | `android-compose` | shipped | `android-compose-fires` | not yet |
| iOS SwiftUI | `ios-swiftui` | shipped | `ios-swiftui-fires` | not yet |
| React Native Expo or bare decision | `react-native-expo` | shipped | `react-native-expo-fires`, `react-native-expo-native-sdk-constraint-fires` | not yet |
| React Native New Architecture and native modules | `react-native-expo/new-architecture-and-native-modules.md` | shipped | none | not yet |
| Expo Router, EAS Build and Update | `react-native-expo/expo-and-eas.md`, `expo-core` upstream row | shipped and optional upstream | `react-native-expo-fires` | not yet |
| EAS Workflows (CI) | proposed row `expo-delivery` | optional upstream (proposed, not in the registry) | none | not yet |
| EAS Observe and update insights | proposed row `expo-delivery` | optional upstream (proposed, not in the registry) | none | not yet |
| React Native upgrades | `react-native-core` upstream row (`upgrading-react-native`), `expo-core` (`expo-upgrade`) | optional upstream | none | not yet |
| Brownfield adoption | `react-native-migration` upstream row, proposed `expo-data-brownfield` | optional upstream | none | not yet |
| Data fetching and caching in Expo | proposed row `expo-data-brownfield` | optional upstream (proposed) | none | not yet |
| React Native testing | `react-native-expo/rn-testing.md` | shipped | none | not yet |
| Native UI components with Expo UI | not proposed (opinionated, overlaps design guidance) | gap | none | not yet |
| TV apps | proposed row `react-native-tv` | optional upstream (proposed) | none | not yet |
| Tablets, foldables and adaptive layouts | none | gap | none | not yet |
| Wearables (Wear OS, watchOS) | none | gap | none | not yet |
| Games and media apps | none | out of scope | none | not yet |
| Mobile security testing and pen test | `pro-security` | out of scope (hand off to `pro-security`) | none | not yet |
| Backend API design and rate limits | `pro-architecture` and the backend stack plugin | out of scope | `mobile-backend-rate-limit-stays-quiet` | not yet |
| Mobile visual design and motion | `pro-design` and `pro-motion` | out of scope (hand off) | none | not yet |
| Legal and store compliance conclusions | `pro-legal` | out of scope (hand off) | none | not yet |

Counts over 33 rows: 18 shipped, 7 optional upstream (4 of them depend on proposed rows not yet in the registry), 3 gaps, 5 out of scope.

## Upstream coverage check

Checked 2026-12-28.
Both bridged repositories were at the pinned commits on that date (callstackincubator/agent-skills at 59e9d17 and expo/skills at 759923e).
Skills in those commits that no registry row installs today:

| Upstream skill | Judgement |
|---|---|
| Expo `eas-workflows`, `eas-observe`, `eas-update-insights` | Proposed as row `expo-delivery`. They cover CI and production performance and error metrics, which the shipped skills do not. Paid EAS services |
| Expo `expo-data-fetching`, `expo-brownfield` | Proposed as row `expo-data-brownfield` |
| Callstack `react-native-tv-best-practices` | Proposed as row `react-native-tv` |
| Expo `expo-ui`, `expo-native-ui`, `expo-design-system`, `expo-animation` | Not proposed. UI building overlaps design plugins and carries upstream style opinions |
| Expo `eas-hosting`, `eas-simulator`, `expo-dom`, `expo-app-clip`, `expo-project-structure`, `expo-web-to-native`, `expo-examples` | Not proposed. Narrow or already covered by `expo-overview` |
| Callstack `writing-user-docs` | Not relevant to mobile engineering |
| Callstack vendored `agent-device`, `dogfood`, `react-native-testing` | Not proposed. They sit under a vendored folder synced from other sources and their own licences were not checked |

Optional companions named elsewhere (latitude-dev/eval-skills, huggingface-trackio) belong to `pro-ai` and `pro-ml`, not here.

## Ranked gap list

1. Per-framework memory leak catalogue (Android context leaks, retain cycles in Swift closures, React Native listeners).
   Closing it: one reference file with detection steps per platform, checked against the leak tooling documentation.
2. Deep links and push have no eval case.
   Closing it: one hard case on an unverified universal link that bypasses sign-in.
3. Release and store review have no eval case.
   Closing it: a case on a rejected build with a mismatched privacy declaration.
4. Tablets, foldables and adaptive layout.
   Closing it: a reference on window size classes and posture handling for Compose and SwiftUI, verified against current documentation.
5. Wearables.
   Closing it: a separate decision on whether Wear OS and watchOS justify a plugin or only a reference.
6. Registry rows for EAS Workflows, EAS Observe, data fetching, brownfield and TV.
   Closing it: the orchestrator reviews `REGISTRY-ROW.proposed.json` and adds the rows to the pro-core registry with a pro-core bump.
7. A live eval run for every case above.
   Closing it: the maintainer approves the paid run (`node tests/run-evals.mjs pro-mobile`).
