# Release readiness

## Store review

Read the current guidelines before you submit and date what you rely on.
Apple App Store Review Guidelines and the Google Play Developer Policy Center both change, so quote the section number and the check date rather than memory.
Common causes of rejection to check ahead of time:

- A login-gated app with no demo account or review notes.
- Missing privacy policy URL or a privacy declaration that does not match what the app collects (Apple privacy manifest and nutrition labels, Play Data safety form).
- Permissions requested with no matching user-facing reason string or an unused permission left in the manifest.
- Account creation without in-app account deletion where the stores require it (check current rules).
- Payments for digital goods outside the store billing system where the store requires its own.
- Crashes on launch on the reviewer's device or OS version.
- Third-party SDKs that need their own privacy declarations.

## Signing

- Keep the upload key and signing key secrets out of the repo and out of CI logs.
- Use Play App Signing so a lost upload key can be reset.
- Record who can reach the Apple developer account, the distribution certificate and the provisioning profiles. Avoid a single person who holds them.
- Automate signing in CI through a secret store and test the pipeline before release day.
- Keep the app id, bundle id and link association files in step with the signing certificates.

## Build hygiene

- Release builds turn on code shrinking and obfuscation where the platform offers it and keep the mapping files (ProGuard or R8 mapping, dSYMs, JavaScript source maps) so crashes can be read.
- Debug flags, test endpoints and logging of personal data are off.
- Version name and build number rise on every upload and come from one source.
- Dependencies are pinned and a lockfile is committed.

## Crash reporting and signals

Wire crash and error reporting before the first external build.
Upload the symbol files in CI.
Track crash-free sessions and the top crash signatures per version.
Define in advance which number pauses a rollout and who looks at it.
Do not log personal data in breadcrumbs.

## Staged rollout

- Play: a percentage rollout on the production track that you can halt.
- App Store: a phased release over seven days that you can pause (check current behaviour).
- Start small, watch crash-free rate and key funnels for each step and name the owner for each step.
- A halted rollout does not remove the build from users who already have it.
  A fix needs a new build or a server-side switch.

## Kill switch and forced update

A shipped binary cannot be recalled, so keep control on the server.

- Remote flags turn a feature off without a release.
  Cache the last flags and default to the safe value when the fetch fails.
- A minimum supported version endpoint lets the app show a blocking "update required" screen.
  Link to the store page, test the screen on a real build and never gate on a value that a captive portal could spoof.
- Old clients must keep talking to the API.
  Version the API and plan the deprecation window against how fast users really update.
- Over-the-air JavaScript updates (Expo, CodePush successors) can fix JS and assets only within store rules.
  See `/pro-mobile:react-native`.

## Pre-release checklist

1. Clean install and upgrade-from-previous both tested on the device matrix.
2. Offline, airplane mode and bad network tested on the main flow.
3. Accessibility pass with the screen reader and the largest text size.
4. Privacy declarations and permission strings match the build.
5. Crash reporting verified by a deliberate test crash on a release build.
6. Rollout plan, owners, halt criteria and the kill switch tested.
7. Review notes, demo account and support contact ready.
