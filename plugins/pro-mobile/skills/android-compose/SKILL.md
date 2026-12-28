---
name: android-compose
description: Use for native Android work in Kotlin and Jetpack Compose - "Compose screen", "ViewModel and StateFlow", "coroutines scope or dispatcher", "collectAsStateWithLifecycle", "recomposition", "remember vs rememberSaveable", "LazyColumn keys", "Navigation Compose route", "Room as source of truth", "WorkManager job", "runtime permission", "TalkBack or contentDescription", "Compose UI test", "app bundle or R8 or Play staged rollout". Not for React Native or Expo (react-native-expo), for iOS (ios-swiftui) or for cross-platform offline sync, identity, secure storage, deep links, push and release readiness (mobile-architecture).
---

# Android with Kotlin and Compose

## Overview

This skill covers the decisions inside one native Android app: where state lives, which scope owns a coroutine, how a screen is tested and how a build reaches users.
Facts about API levels, Play policy and library versions change.
Anything of that kind is marked "check current documentation" or dated to a source in [sources.md](sources.md).

## When to use

- A Compose screen, ViewModel, repository, Room table or WorkManager job is being written or reviewed.
- A bug looks like a lifecycle leak, a cancelled coroutine, a wasted recomposition or lost state on rotation.
- A release path (signing, bundle, shrinking, staged rollout) needs checking.

## When to stay quiet

A one-line question about a Kotlin syntax detail, a colour or a padding value needs none of this.
Answer it directly.
Cross-platform concerns go to `mobile-architecture`.
A threat model goes to `security-architect`.

## Evidence collection

1. Read `build.gradle` or `build.gradle.kts` files, the version catalog, `AndroidManifest.xml` and the package layout.
2. Find the existing pattern for one screen end to end (composable, ViewModel, repository, data source) and follow it before proposing another.
3. Note `minSdk` and `targetSdk` from the files.
   Never state what a given API level supports from memory.
4. Ask at most four questions, only what files cannot answer: whether the app must work offline, which devices matter, who owns release and what crash rate is acceptable (UNSET if not given).

## Procedure

1. Shape the data flow: UI state is one immutable class per screen exposed as `StateFlow`; events go up as function calls.
   Detail in [architecture-and-coroutines.md](architecture-and-coroutines.md).
2. Pick the owner of each piece of state: composable for pure UI state, ViewModel for screen state, repository or Room for data that outlives the screen.
   Detail in [compose-state-and-ui.md](compose-state-and-ui.md).
3. Assign every coroutine to a scope with a lifetime and inject dispatchers.
4. Route navigation through one graph with typed routes as documented for the version in use.
5. Put persistent work that must finish even if the app closes in WorkManager with its constraints; keep screen work in the ViewModel scope.
6. Request a permission at the moment of need, handle denial and permanent denial.
7. Add semantics and test them; then plan tests and release per [android-testing-and-release.md](android-testing-and-release.md).

## Decision criteria

- Single source of truth per data type; the UI observes it and never copies it.
- Prefer state hoisting over a state holder inside a leaf composable.
- Prefer a lifecycle-aware collector over a plain collector in UI code.
- Use WorkManager for persistent work that must finish even if the app closes (it documents immediate, long running and deferrable types); work tied to the visible screen stays in the ViewModel scope.
- Prefer a fake over a mock for repositories in tests so tests survive refactors.
- When two options are close, choose the one that is easier to test without an emulator.

## Worked example

Fictional app Tidepool Notes lists notes from a Room table and syncs from a server.
The note list screen has `NotesViewModel` exposing `StateFlow<NotesUiState>` built from `repository.observeNotes()`.
The repository returns a `Flow` from the Room DAO, so the database is the source of truth and a refresh only writes to Room.
The screen calls `collectAsStateWithLifecycle()` and passes plain values and lambdas down to `NoteRow`.
The `LazyColumn` uses `key = { it.id }` so row state follows the note when the list reorders.
Pull to refresh calls `viewModel.refresh()`; the repository does the network call under `withContext(ioDispatcher)` and writes results to Room.
Deferred upload of edits is a `OneTimeWorkRequest` with a network constraint.
The sync rules belong to `mobile-architecture`.

## Difficult case

State disappears after the user rotates the device on a form screen.
The field value lives in `remember`, which survives recomposition but not a configuration change.
Moving it to `rememberSaveable` fixes simple text.
If the form holds a large draft, keep it in the ViewModel with `SavedStateHandle` and say which data may be lost on process death.
Do not fix this by locking orientation.

## Failure modes to avoid

- Launching coroutines in `GlobalScope` or a scope with no owner.
- Collecting a Flow in a composable with plain `collectAsState` when the screen can be in the background.
- Hardcoded dispatchers that make tests slow or flaky.
- A ViewModel that holds a `Context`, a View or a composable reference.
- Mutable collections as Compose state.
- Lazy list items with no stable key or a key that is the index.
- Catching `CancellationException` and swallowing it.
- Asking for every permission at first launch.
- Release builds never exercised with shrinking enabled.
- Stating an API level, policy deadline or library version as fact with no source.

## Verification

- Run the unit tests and the Compose tests that exist; quote the result.
- Rotate the device and background the app on the changed screen and confirm state holds.
- Turn on TalkBack for the changed screen and move through it once.
- For a release change, build the release variant with shrinking on and run the smoke path on it.
- Every dated fact cites [sources.md](sources.md) or says "check current documentation".

## Output

Name the files read, the recommended structure for the change, the code or diff, the tests added and the checks still open.
List each assumption with who can confirm it.
Mark unknown targets UNSET.
