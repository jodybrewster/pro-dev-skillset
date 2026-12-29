---
name: mobile-architecture
description: Use for platform-neutral mobile app design and review - "offline-first", "sync queue", "token storage", "OAuth with PKCE on mobile", "Keychain or Keystore", "deep link", "universal link", "app link", "push notification payload", "accessibility on mobile", "app startup time", "release readiness", "staged rollout", "forced update", "kill switch". Covers local database as source of truth, sync with idempotency keys, identity and secure storage, deep links, push, accessibility, performance, device matrix and store release. Not for Jetpack Compose code (android-compose), SwiftUI code (ios-swiftui), React Native or Expo specifics (react-native-expo), installing upstream skills (mobile-skills-bridge) or web and backend design (pro-architecture).
---

# Mobile architecture

## Overview

A mobile app runs on a device the team does not control, on a network that drops, under an operating system that kills it at will and behind a store that gates every release.
This skill covers the decisions that stay the same across Android, iOS and React Native.
Platform code lives in the sibling skills.
The output is a decision or a review with evidence, not a lecture.

## When to use

- A new app or feature needs an offline, identity, link or push design.
- A diff touches token storage, a deep link handler, a sync queue, a push payload or a release configuration.
- Someone asks whether an app is ready for store review or a staged rollout.
- A review needs the mobile lens that a web or backend review does not have.

## When to stay quiet

- A one-line question such as "what is an app" needs a one-line answer.
- Web CSS, a Django view or a Next.js route has no mobile concern.
- Compose, SwiftUI and Expo specifics go to their own skills.
- A backend API design with no client constraint goes to `/pro-architecture:solution`.

## Evidence collection

Read the repo before asking anything.
Find the platforms (`android/`, `ios/`, `app.json`, `eas.json`, `*.xcodeproj`, `build.gradle*`), the local store (SQLite, Room, Core Data, Realm, MMKV), the HTTP client and where tokens are written.
Read the manifest and `Info.plist` for link and push configuration.
Ask at most four questions and mark every answer you do not get as UNSET:

1. Which platforms and the lowest OS versions you must support.
2. Whether the app must work offline and for how long.
3. What the data sensitivity is (health, finance, children, none).
4. How often you can ship and whether a server can force an upgrade.

## Decision criteria

Walk these in order and skip a lens with nothing to say.

| Lens | The question | Detail |
| --- | --- | --- |
| Data | Where is the source of truth when the network is gone | [offline-and-sync.md](offline-and-sync.md) |
| Identity | Where do tokens live and who can read them | [identity-and-secure-storage.md](identity-and-secure-storage.md) |
| Entry points | What can start the app with attacker-chosen input | [deep-links-and-push.md](deep-links-and-push.md) |
| Release | Can a bad build be stopped after it ships | [release-readiness.md](release-readiness.md) |
| Accessibility | Can a screen reader user finish the main flow | below and [accessibility-audit.md](accessibility-audit.md) |
| Performance | What does the user wait for and what does it cost the battery | below and [performance-and-startup.md](performance-and-startup.md) |
| Lifecycle | What survives a rotation, a background kill and a relaunch | [lifecycle-and-process-death.md](lifecycle-and-process-death.md) |
| Incidents | Which cohort crashes and what changed | [crash-and-incident-diagnosis.md](crash-and-incident-diagnosis.md) |

Accessibility checks that apply on every platform:

- Every control that has no visible text has an accessible name (a label on an icon button).
- Touch targets are at least 44 by 44 points on iOS and 48 by 48 dp on Android, as the platform guidelines state (check current guidelines).
- Text follows the system size setting (Dynamic Type, font scale) and the layout survives the largest setting.
- Contrast holds for normal and dark themes and meaning never rests on colour alone.
- Focus order follows reading order and a modal traps focus until it closes.

Performance checks that apply on every platform:

- Cold start does the minimum before the first frame and defers the rest.
- Nothing blocks the main thread: network, disk, JSON parsing of large payloads and image decoding run elsewhere.
- Lists are virtualised and images are sized for the view.
- Background work uses the platform scheduler and respects battery and data-saver modes.
- Measure on a low-end device before you call anything fast.
  Treat numbers from a simulator as estimates.

## Device testing matrix

Choose the matrix from the audience, not from what the team owns.
Cover the oldest supported OS, the current OS, one low-memory Android device, one small screen, one tablet or foldable if supported, a slow network profile, offline mode and a locale with long strings and right-to-left text.
Use analytics for the real device share when you have it and mark the matrix as an estimate when you do not.

## Worked example

Fictional app: Larkspur Courier, a driver app that records proof of delivery.
Drivers lose signal in tunnels and car parks.

The team stored deliveries in memory and posted each one when the screen closed.
The review found three things.
The post had no idempotency key so a retry after a timeout could create two deliveries.
The refresh token sat in plain preferences.
The "open delivery" link opened any delivery id without checking the signed-in driver.

The fix: a local table is the source of truth and the screen writes there.
An outbox row carries a client-generated UUID that the server stores as a unique key.
The refresh token moves to the Keystore and Keychain and the link handler loads the delivery only through an authorised query.
Verification: a test that kills the network after the server accepted a post and replays it must leave one delivery.

## A difficult case

The product owner wants "works offline" for a feature whose rules the server owns, such as a price quote.
A local write that the server later rejects leaves the user with a promise the business cannot keep.
Treat the action as a request that is pending and show that state. Decide in advance what the user sees when the server says no.
Do not copy server rules into the client to fake certainty.

## Failure modes

- Treating the simulator as the device.
- Putting a secret in the bundle because "the app is closed source".
- Retrying a write with no idempotency key.
- A deep link that skips the login screen because the screen was reached "from inside the app".
- A release with no way to turn a feature off or force an upgrade.
- Accessibility added after design freeze.
- Quoting a store rule from memory.
  Check the current Apple and Google policies and date what you quote.

## Verification

- Every claim in the output cites `path:line` or says UNSET.
- Offline claims are backed by a test or a manual step that runs in airplane mode.
- Link and push claims name the exact handler and the validation it performs.
- Release claims name the console setting or config key, not a general intention.

## Output

A short decision record or a findings list.
Each finding has evidence, the failure scenario, severity, a remediation and a verification step.
Send a mobile diff to the `mobile-reviewer` agent for a fresh-context pass.
For cost-of-reversal decisions record an ADR with `/pro-ai-sdlc:adr` (or `/pro-ai-sdlc-egm:adr`) when one of those is installed, otherwise as a decision section in the output.
Run this skill through `/pro-mobile:architecture`.
