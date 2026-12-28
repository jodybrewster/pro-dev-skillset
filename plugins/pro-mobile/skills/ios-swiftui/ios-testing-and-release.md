# iOS testing and release

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Test layers

| Level | Tool | Proves |
| --- | --- | --- |
| Unit | XCTest or Swift Testing | model state transitions, services, mappers |
| UI | XCUITest | a critical flow on a simulator or device |
| Previews | SwiftUI previews | visual states exist for loading, empty, error and large text |
| Device | real hardware | VoiceOver, background behaviour, Keychain, push |

Check current documentation for how Swift Testing and XCTest coexist and for the toolchain each needs before moving tests.

## Unit tests

- Inject fake services into models; await the model's async method and assert the state.
- Keep a fake clock or injected dates so time does not make tests flaky.
- Test cancellation: start work, cancel the task and assert no write happened.
- Cover empty, error and loading states.

## UI tests

- Use accessibility identifiers for elements without stable text.
- Launch with arguments that load fixture data and skip onboarding.
- Keep few and focused: sign in, the main create-and-save flow, restore after relaunch.
- Capture screenshots on failure.

## Previews

Preview the states, not only the happy path: empty, long text, largest Dynamic Type, dark mode and right-to-left.
A preview is a fast check; it does not replace a test.

## Release path

1. Signing and provisioning: manage with the team's account settings and Xcode; keep certificates and keys out of the repository and use the CI secret store.
   Say which method the team uses (automatic or manual) rather than assuming.
2. Upload: Xcode uploads builds to App Store Connect; the distribution page describes uploading, TestFlight testing and App Review submission.
3. TestFlight: invite internal testers first, then external groups; external builds may need beta review (check current documentation).
4. Privacy manifest: apps and SDKs can include a privacy manifest that records data collected and the required reason APIs used.
   Describe each required reason API use accurately and check that each SDK ships its own manifest.
   The list of covered APIs and the reasons change; check current documentation each release.
5. App Review: read the current App Store Review Guidelines for the features used (accounts, payments, tracking, user content).
   Never state a rule from memory.
6. Phased release: App Store Connect offers phased release for updates; review the current behaviour and the pause control in the help pages before promising a rollout shape.
7. Rollback: there is no way to pull an installed version; a fix is a new build.
   Plan a remote minimum-version check or feature flag (see `mobile-architecture`).

## Checks before release

- Release build from the archive, not a debug run, passes the smoke path.
- Entitlements and capabilities match what the app uses.
- Privacy manifest and the App Store privacy answers match what code and SDKs collect.
- Crash reporting symbols (dSYMs) archived.
- Phased release choice and halt criteria written down (UNSET until agreed).
