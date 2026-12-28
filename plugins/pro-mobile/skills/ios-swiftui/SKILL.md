---
name: ios-swiftui
description: Use for native iOS work in Swift and SwiftUI - "SwiftUI view", "@Observable model", "State vs Binding vs Environment", "MainActor", "actor or Sendable warning", "async await task cancellation", "NavigationStack path", "SwiftData vs Core Data", "Keychain item", "BGTaskScheduler", "VoiceOver or Dynamic Type", "XCTest or Swift Testing", "TestFlight, phased release, signing, privacy manifest". Not for React Native or Expo (react-native-expo), for Android (android-compose) or for cross-platform offline sync, identity, secure storage, deep links, push and release readiness (mobile-architecture).
---

# iOS with Swift and SwiftUI

## Overview

This skill covers the decisions inside one native iOS app: which type owns state, which actor runs which code, how navigation is modelled, where data is stored and how a build reaches users.
OS availability, store rules and framework behaviour change by release.
Mark them "check current documentation" or date them to a source in [sources.md](sources.md).

## When to use

- A SwiftUI view, observable model, actor, persistence layer or background task is being written or reviewed.
- A bug looks like a main-thread violation, a Sendable or data-race diagnostic, a view that redraws too often or state that resets.
- A build must be signed, tested through TestFlight or released in phases.

## When to stay quiet

A one-line question about a Swift operator, an SF Symbol name or a padding value needs none of this.
Answer it directly.
Cross-platform concerns go to `mobile-architecture`.
A threat model goes to `security-architect`.

## Evidence collection

1. Read the Xcode project or `Package.swift`, the deployment target, the entitlements and the `Info.plist` or its build settings.
2. Find the existing pattern for one feature end to end (view, model, service, store) and follow it before proposing another.
3. Note the minimum deployment target from the files.
   Do not state what an API supports at a given OS version from memory; check the page.
4. Ask at most four questions, only what files cannot answer: offline needs, supported devices, who owns signing and release, acceptable crash rate (UNSET if not given).

## Procedure

1. Choose the model layer: observable model classes with the Observation framework are the default for new SwiftUI code at the deployment target the project has.
   State MVVM and TCA neutrally; see [concurrency-and-architecture.md](concurrency-and-architecture.md).
2. Assign actor isolation: views and view models on `MainActor`, slow work in async functions or actors, values crossing boundaries `Sendable`.
3. Pick the state wrapper for each piece of data: [swiftui-state-and-ui.md](swiftui-state-and-ui.md).
4. Model navigation as data (a path) so it can be restored and deep linked.
5. Choose persistence by the data: SwiftData or Core Data for structured records, Keychain for secrets, files or user defaults for small preferences.
6. Use a background task only for work the system may run later; it gives no guarantee of timing.
7. Add accessibility labels and test with VoiceOver and the largest Dynamic Type; then plan tests and release per [ios-testing-and-release.md](ios-testing-and-release.md).

## Decision criteria

- Prefer value types and single ownership of state; one owner per piece of data.
- Prefer structured concurrency (`async let`, task groups) to detached tasks.
- Prefer isolating a type to an actor over adding locks.
- SwiftData versus Core Data: choose by the deployment target, the need for features the project already uses and team familiarity; say what was compared, not that one is better.
- When two options are close, choose the one testable without a simulator.

## Worked example

Fictional app Larkspur Journal shows entries and edits one entry.
`EntriesModel` is an `@Observable` `@MainActor` class holding `entries: [Entry]` and a `load()` async method that calls `EntryStore`, an actor wrapping persistence.
`EntryListView` owns the model with `@State` where it creates it, or reads it from the environment where a parent injects it.
Rows are `ForEach(model.entries)` over `Identifiable` values with stable ids, so identity survives reordering.
Navigation is `NavigationStack(path: $router.path)` with `navigationDestination(for: Entry.ID.self)`.
The detail view makes a `Bindable` from the model to bind fields.
The login token goes in the Keychain through a small wrapper; the sync and identity rules belong to `mobile-architecture`.

## Difficult case

A list row loses its text field contents when the data refreshes.
The cause is changing identity: the model rebuilds entries with new `UUID()` values on each load, so SwiftUI treats rows as new views.
Use the stable server or database id as identity.
Do not hide it with `.id(UUID())` or by delaying the refresh.

## Failure modes to avoid

- Updating UI state from a background context with no `MainActor` isolation.
- Silencing a Sendable diagnostic with `@unchecked Sendable` without a written reason.
- `Task { }` started in a view body or `onAppear` with no cancellation and no owner.
- Ignoring `Task.isCancelled` or `CancellationError` in long work.
- Using `ObservableObject` and `@Observable` in the same model by accident.
- Navigation held in several `@State` booleans instead of one path.
- Secrets in user defaults or in source.
- Hardcoded font sizes that ignore Dynamic Type.
- Treating a background task as a timer.
- Stating an OS version, store rule or required-reason list from memory.

## Verification

- Build and run the unit tests; quote the result.
- Run with strict concurrency checking on, as the project permits then quote new diagnostics.
- Walk the changed screen with VoiceOver and at the largest Dynamic Type.
- Exercise the changed flow after an app relaunch to confirm restored state.
- Every dated fact cites [sources.md](sources.md) or says "check current documentation".

## Output

Name the files read, the recommended structure, the code or diff, the tests added and the checks still open.
List each assumption with who can confirm it.
Mark unknown targets UNSET.
