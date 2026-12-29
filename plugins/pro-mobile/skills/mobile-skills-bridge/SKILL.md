---
name: mobile-skills-bridge
description: Bridge to community and official mobile agent skills (Callstack agent-skills and Expo's official skills) - react-native-best-practices, upgrading-react-native, react-navigation, assess-react-native-migration, react-native-brownfield-migration, create-react-native-library, github-actions for React Native CI, expo-overview, expo-router, eas-update, eas-app-stores, expo-dev-client, expo-module, expo-upgrade. Use for deep React Native performance work (FPS, TTI, bundle, jank), a React Native or Expo SDK upgrade, React Navigation, a native-to-React-Native migration, a RN library, or Expo and EAS tasks that need the full upstream procedure. This is a BRIDGE (not vendored); the skills install via the /pro-core:pro-dev command. For the Expo or bare decision use react-native-expo; for offline, identity, links and release design use mobile-architecture.
---

# mobile-skills-bridge

This is a bridge, not a vendored skill.
The engines are two upstream skill sets, each pinned to a commit and installed with the [`npx skills add`](https://github.com/vercel-labs/skills) CLI.
They are deliberately not copied into this marketplace.

## When to route here

Route to an upstream skill (install name in `code`) when the ask is:

- Measuring and fixing slow frames, startup time, bundle size, memory leaks or re-renders in a React Native app -> `react-native-best-practices`.
- Upgrading React Native from one version to another -> `upgrading-react-native`.
- Stacks, tabs, drawers, headers or safe areas with React Navigation -> `react-navigation`.
- Deciding whether to move a native iOS or Android app to React Native -> `assess-react-native-migration` (not installed by default).
- Carrying out an accepted brownfield migration -> `react-native-brownfield-migration` (not installed by default).
- Creating a React Native library or a local native module -> `create-react-native-library` (not installed by default).
- GitHub Actions builds of a React Native app for simulator and emulator -> `github-actions` (not installed by default).
- Data fetching, caching or offline handling in an Expo app -> `expo-data-fetching` (not installed by default).
- Embedding Expo or React Native in an existing native app -> `expo-brownfield` (not installed by default).
- A React Native TV app: focus, D-pad navigation, 10-foot layout -> `react-native-tv-best-practices` (not installed by default).
- Any Expo task: start at `expo-overview`, then `expo-router` for routes, `eas-update` for over-the-air updates, `eas-app-stores` for builds and store submission, `expo-dev-client` for development builds, `expo-module` for native modules and `expo-upgrade` for SDK upgrades.

Stay in pro-mobile's own skills for the Expo or bare decision and OTA store-rule judgment (`react-native-expo`) and for offline, identity, links, push and release design (`mobile-architecture`).

## Skill catalog (install names)

| Install name | Source | Use it for | Row | Pinned commit |
| --- | --- | --- | --- | --- |
| `react-native-best-practices` | [callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills/tree/59e9d17446a248b21d86f078fcd0bd2d36db1ca4/skills/react-native-best-practices) (MIT) | Measure, optimise and re-measure React Native performance | `react-native-core` (opt-in) | `59e9d17446a248b21d86f078fcd0bd2d36db1ca4` |
| `upgrading-react-native` | same repo | Version upgrades with template diffs | `react-native-core` | same |
| `react-navigation` | same repo | React Navigation UI patterns | `react-native-core` | same |
| `assess-react-native-migration` | same repo | Read-only decision on migrating a native app | `react-native-migration` (opt in) | same |
| `react-native-brownfield-migration` | same repo | Incremental brownfield integration | `react-native-migration` | same |
| `create-react-native-library` | same repo | Library and native module scaffolding | `react-native-migration` | same |
| `github-actions` | same repo | React Native CI build artifacts | `react-native-migration` | same |
| `expo-data-fetching`, `expo-brownfield` | [expo/skills](https://github.com/expo/skills/tree/759923e0f388dbdab41d014a47fbf87a74bf6621/plugins/expo) (MIT) | Data fetching and offline; Expo in an existing native app | `expo-data-brownfield` (opt-in) | `759923e0f388dbdab41d014a47fbf87a74bf6621` |
| `react-native-tv-best-practices` | callstackincubator/agent-skills (MIT) | React Native TV apps | `react-native-tv` (opt-in) | `59e9d17446a248b21d86f078fcd0bd2d36db1ca4` |
| `expo-overview`, `expo-router`, `eas-update`, `eas-app-stores`, `expo-dev-client`, `expo-module`, `expo-upgrade` | [expo/skills](https://github.com/expo/skills/tree/759923e0f388dbdab41d014a47fbf87a74bf6621/plugins/expo) (MIT) | Official Expo and EAS guidance | `expo-core` (opt-in) | `759923e0f388dbdab41d014a47fbf87a74bf6621` |

Two more opt-in rows add `expo-data-brownfield` (`expo-data-fetching`, `expo-brownfield`) and `react-native-tv` (`react-native-tv-best-practices`, from the Callstack pin).
`expo-data-fetching` prefers `expo/fetch` over axios; present that as the upstream's opinion.
`expo-brownfield` embeds Expo in an existing native app and complements `assess-react-native-migration`, which still comes first.
A third drafted row, `expo-delivery` (`eas-workflows`, `eas-observe`, `eas-update-insights`), is not in the registry: it uses paid EAS services and runs an unpinned `eas-cli@latest`.
Do not tell the person to install it and keep answering EAS delivery questions from `react-native-expo` and `eas-update`.

The upstream content is pinned and may lag the current React Native and Expo releases.
Where it disagrees with the official documentation at reactnative.dev or docs.expo.dev, the documentation wins.
Some Expo skills use paid EAS services and say so.
Ask the person before any build, upload or submit step.

## How to use the bridge

1. Check whether the skill is installed.
   Upstream skills land in `.claude/skills/<install-name>/SKILL.md` (project scope) or the same path under the user's skills folder (user scope).
   - If present: load that `SKILL.md` and follow it.
   - If absent: tell the person this is a bridge and the skill is not installed, tell them to run `/pro-core:pro-dev install` (or `/pro-mobile:install`), then stop.
     Never install it yourself.
2. Defer to the upstream skill for the work.
   Do not reimplement its steps here.
3. Where the upstream skill and the official docs disagree, the docs win.

## Keeping the skills installed and current

Use the `/pro-core:pro-dev` command (in pro-core):

- `/pro-core:pro-dev check` - report which install names are present and where.
- `/pro-core:pro-dev install` (or `/pro-mobile:install`) - asks about each row; every row is opt-in because native-only Android and iOS teams need none of them.
- `/pro-core:pro-dev update` - re-run the install.
  The pinned commits live in pro-core's engine registry, so they move only in a reviewed pro-core release and a new upstream revision is read first.

---

_Bridge to [callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills) (MIT, Copyright (c) 2026 Callstack Incubator) and [expo/skills](https://github.com/expo/skills) (MIT, Copyright 650 Industries, Inc.). No upstream content is vendored here; this file is an original pointer and router. Install and license terms are governed by the upstream repos._
