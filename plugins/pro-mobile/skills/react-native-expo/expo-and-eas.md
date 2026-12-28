# Expo and EAS

Facts below come from the sources listed in [sources.md](sources.md), checked 2026-12-28.
Commands and options change, so confirm with `npx eas-cli --help` and the current docs before you run one.

## Continuous native generation

Expo can generate `ios/` and `android/` from `app.json` or `app.config.ts` plus config plugins.
The command is `npx expo prebuild`.
Treat the native folders as build output and keep them out of git when you rely on this flow.
Every native change then goes through config, not a hand edit.

Config plugins:

- A config plugin is a function that edits the generated native projects (manifest entries, plist keys, Gradle settings).
- Add a library's plugin to the `plugins` array and run prebuild.
- Write a small plugin when a library needs a manifest or plist change that its own plugin does not cover.
- Keep plugins idempotent so a repeat prebuild changes nothing.

When native folders are committed (bare flow) the folders are the source of truth and prebuild would overwrite them, so do not run it there without a clean tree and a review of the diff.

## Expo Router

- Files under `app/` are routes.
  Folders in parentheses are groups that add no URL segment.
  `_layout` files hold shared navigation chrome.
- Put the auth gate in a layout that redirects when there is no session, not in each screen.
- A deep link maps to a route path, so a route is also a public entry point.
  See `/pro-mobile:architecture` for the link rules.
- Typed routes catch broken links at compile time when enabled.

## EAS Build

- Profiles in `eas.json` separate development, preview and production.
- A development build includes the dev client and suits daily work.
  Expo Go cannot load custom native code.
- A preview build is for testers.
  A production build is for the store.
- Keep credentials in EAS or your own secret store and never in the repo.
- Pin the Node version and the image in the profile for reproducible builds.
- Cost and limits depend on the plan: check current pricing and limits.

## EAS Update

An update is a JavaScript bundle and assets uploaded to a branch.
A channel is a name baked into the binary at build time and mapped to a branch.
The binary asks its channel for the newest compatible update.

Runtime version:

- The runtime version states which native code the binary contains.
- An update is served only to binaries with the same runtime version.
- The `fingerprint` policy computes it from the native inputs, so any native change gives a new value.
- A manual value or the `appVersion` policy needs discipline: bump it whenever native code changes.

Safe flow:

1. Publish to a branch mapped to a preview channel.
2. Install the matching preview binary and check the update lands (a cold start is often needed to apply it).
3. Promote or republish to production.
4. Keep the previous update id so you can republish it or roll back to it.

## What over-the-air updates may and may not change

Expo's FAQ says updates must follow the platform and store rules and that changes to app behaviour usually need review (checked 2026-12-28).
Apple guideline 2.5.2 says an app may not download, install or execute code that introduces or changes features or functionality (checked 2026-12-28).
Google Play's Device and Network Abuse policy says interpreted code loaded at run time must not allow violations of Play policy (checked 2026-12-28).
Do not treat any of this as legal advice and read the current text before you rely on it.

A reasonable working rule:

| Change | Over the air | Needs a new binary |
| --- | --- | --- |
| Bug fix in JavaScript | Usually fine | No |
| Copy, layout and asset fixes | Usually fine | No |
| New native module or SDK | Not possible | Yes |
| Permission or entitlement change | Not possible | Yes |
| New feature that changes what the app does for review purposes | Risky: may breach store rules | Prefer a store release |
| A kill switch on a shipped feature | Fine through a flag | No |

When unsure, ship through the store.

## Environment and secrets

- Values read through `process.env.EXPO_PUBLIC_*` are inlined into the bundle and readable by anyone.
  Use them for public config only.
- A secret must stay on a server.
  A build-time secret that ends up in the bundle is not a secret.

## Upgrades

- Move one SDK version at a time and read the changelog for each.
- Run `npx expo install --fix` to align package versions with the SDK (check current CLI).
- Re-run prebuild in a clean copy and compare the native diff.
- Upstream skills `expo-upgrade` and `upgrading-react-native` cover the steps in depth.
  Use `mobile-skills-bridge` to reach them.
