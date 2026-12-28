# Android testing and release

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Test pyramid for a Compose app

| Level | Tool | What it proves |
| --- | --- | --- |
| Unit | JUnit with `runTest` and fakes | ViewModel state transitions, repository rules, mappers |
| Compose UI | `createComposeRule` from `ui-test-junit4` | a composable renders state and sends events |
| Local UI | Robolectric | Compose or View tests on the JVM without an emulator |
| Instrumented | emulator or device | Room migrations, permissions, real lifecycle |
| End to end | a few critical paths on a device matrix | the release build works |

Keep most tests at the unit and Compose levels.
Robolectric is faster but is not a real device; keep a few instrumented runs for anything platform specific.

## Unit tests

- Replace the main dispatcher with a test dispatcher in a rule.
- Use fake repositories that expose a `MutableStateFlow` then assert the sequence of `UiState` values.
- Test cancellation: start work, cancel the scope, assert nothing is written afterwards.
- Test the empty, error and loading states, not only success.

## Compose UI tests

- Find nodes by semantics (`onNodeWithText`, `onNodeWithContentDescription`, test tags for the rest).
- Test a stateless composable by passing state in; avoid launching the whole app for a leaf.
- Assert accessibility: that important nodes have a description and that the click action is present.
- Use idling or `waitUntil` for async work; never `Thread.sleep`.

## Device matrix

Choose devices from data, not habit.
Use the app's own analytics for the OS versions and screen sizes real users have.
When there is none, mark the matrix UNSET and propose a small set: one small phone, one large phone, one tablet or foldable if the manifest supports it, the lowest supported OS and the newest.
Run the matrix on a device farm or emulators in CI.
Say which service; do not quote pricing.

## Release path

1. Signing: the signing page describes signing a bundle with an upload key and letting Play App Signing handle the app signing key.
   Keep the upload keystore out of the repository and out of logs; secrets come from the CI secret store.
2. Format: Android App Bundle is the documented publishing format for new apps on Google Play (as documented on 2026-12-28; check current documentation).
3. Shrinking: enable R8 for release (`isMinifyEnabled`, resource shrinking).
   Keep rules narrow; a broad keep rule defeats shrinking.
   Test the release variant, because reflection and serialization libraries break when a class is renamed or removed.
   Keep the mapping file for each release so crash reports can be read.
4. Versioning: `versionCode` increases on every upload; `versionName` is what people see.
5. Play Console: upload to an internal or closed track first, then a staged rollout with a percentage that you choose.
   The console shows crash and ANR data per release; set the halt criteria before starting (UNSET until agreed).
6. Rollback: a staged rollout can be halted; a fix ships as a new version with a higher `versionCode`.
   There is no recall of installed copies, so plan a remote kill switch or minimum-version prompt (see `mobile-architecture`).

Store policy, review time, target API requirements and data safety form rules change often.
Say "check current documentation" and link the Play Console help; never state a deadline from memory.

## Checks before release

- Release build installed from the bundle (not the debug build) passes the smoke path.
- Mapping file archived.
- Permissions in the manifest match what the app uses.
- Data safety answers match what the SDKs collect.
- Rollout percentage and halt criteria written down.
