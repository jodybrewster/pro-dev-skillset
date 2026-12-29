# New Architecture and native modules

The New Architecture replaces the asynchronous bridge with JSI, TurboModules for native modules, Fabric for rendering and Codegen for typed interfaces.
Its status depends on the React Native or Expo SDK version, so read the version first and then decide.

## Where each version stands

Checked against the official pages on 2026-12-28 (see [sources.md](sources.md)).

| Version | State of the New Architecture |
|---|---|
| React Native 0.76 | Enabled by default, with an interop layer so most apps and libraries keep working |
| React Native 0.82 | Always on, cannot be switched off |
| Expo SDK 54 or earlier | The legacy architecture is still available, read the Expo guide for the SDK in use |
| Expo SDK 55 and later | Always on, cannot be disabled (SDK 55 uses React Native 0.83) |

So the question "should we adopt it" applies only to apps still on an older React Native.
For anything on 0.82 or SDK 55 and later the question is whether every dependency works with it.
Hermes is the default JavaScript engine in React Native.

## What the interop layer does and does not do

The React Native team describes an automatic interoperability layer with the old architecture.
Most apps run on it with no code change.
The documented limits are that it does not support access to custom Shadow Nodes or concurrent features.
Libraries that reach into bridge internals, use custom shadow nodes or rely on the order of bridge calls are where trouble shows up.

## Dependency audit

1. List every dependency with native code (anything with `ios/`, `android/` or a config plugin).
2. For each, check the React Native Directory entry for New Architecture support and the library's release notes and issues.
3. Run `npx expo-doctor` in an Expo project.
   It integrates with the directory and flags unmaintained, incompatible or untested libraries.
4. Mark each: supported, supported with a version bump, untested, unsupported, unmaintained.
5. For unsupported or unmaintained ones decide between upgrading, replacing, forking and patching or writing an Expo module.
6. Test on release builds on both platforms, because many failures appear only in release (missing native registration, strict type conversion).

The Expo guide suggests a practical probe: on a branch remove the incompatible libraries until the app runs and use that to size the remaining work.

## Decision table

| Situation | Recommendation |
|---|---|
| New app on a current Expo SDK | Nothing to decide, it is on |
| On React Native 0.76 to 0.81 with all dependencies supported | Stay on the default and plan the upgrade past 0.82 |
| On an older version with an unsupported library and no replacement | Defer, name the blocker and its owner, set a review date |
| On an older version and a critical library is unmaintained | Replace it first, measure, then upgrade |
| Own native modules written for the old bridge | Port to TurboModules or the Expo Modules API in the order of usage, keep the interop layer meanwhile |
| Performance complaint used as the reason to adopt | Measure first, the architecture is not a performance fix by itself |

Do not promise a speedup.
Measure start time, frame rate and memory before and after on the same device.

## Writing native code

| Option | Use when | Cost |
|---|---|---|
| Expo Modules API (Kotlin and Swift) | The app uses Expo, the module is app-specific or small | Least boilerplate, works with config plugins |
| TurboModule with Codegen (spec in TypeScript) | Bare React Native, a library for the community | More setup, typed contracts |
| Fabric native component | A custom native view | Needs a Codegen spec for props and events |
| JavaScript only | A pure JavaScript library does the job | No native build burden |

Prefer a maintained library to your own module.
Every native module adds a build, an upgrade path and two platforms to test.

## Upgrade risk checklist

- Read the release notes between versions and the upgrade helper diff for native files.
- Upgrade one minor version at a time on a branch and run the full test suite and a release build.
- In Expo, upgrade the SDK and let the tooling align package versions rather than editing them by hand.
- Check the runtime version policy for EAS Update, because a native change needs a new binary (see [expo-and-eas.md](expo-and-eas.md)).
- For a managed upgrade route to `upgrading-react-native` or `expo-upgrade` through `mobile-skills-bridge` when installed.

## Worked example

Fictional app Dunmere Rail is on React Native 0.74 and the team asks whether to turn on the New Architecture to fix list jank.
The audit finds two libraries: a chart library with a maintained New Architecture release and a seat-map view that is unmaintained and uses a custom shadow node.
The jank trace shows the JavaScript thread busy with an expensive list item render, which the new architecture does not change.
Recommendation: fix the list item render now with a measured before and after.
Plan the upgrade as a separate piece of work gated on replacing the seat map.
Do not state an expected speedup from the new architecture.

## When evidence is missing

Ask for the React Native or Expo SDK version, the list of native dependencies and whether the app is Expo or bare.
Without the version, say which statements depend on it and give the table.

## Failure modes

- Treating the New Architecture as a switch on a version where it is already forced.
- Trusting a debug build for compatibility.
- Leaving an unmaintained native library in place with no owner.
- Hand-editing native folders in an Expo project that uses prebuild.
- Writing a native module where a maintained library exists.
- Claiming a performance gain without a measurement.
