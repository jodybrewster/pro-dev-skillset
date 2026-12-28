# SwiftUI state and UI

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Choosing the wrapper

| Need | Use |
| --- | --- |
| A value owned by this view (a toggle, a field draft) | `@State`, marked `private` |
| A reference-type model created by this view | `@State` holding an `@Observable` instance |
| Edit a value owned by a parent | `@Binding` |
| Bind to a property of an observable model | `@Bindable` |
| Shared model or setting from an ancestor | `@Environment` |
| Legacy `ObservableObject` | `@StateObject`, `@ObservedObject`, `@EnvironmentObject` only where the project still uses them |

The `State` page notes that with Xcode 27 or later the system uses a macro in place of the property wrapper (as documented on 2026-12-28).
Check current documentation for the toolchain the project builds with.

## Rules

- `@State` is the source of truth for the view that declares it; do not initialise it from a parent value expecting it to update.
- Pass the smallest thing a child needs: a value, a binding or a closure.
- Keep view bodies cheap and free of side effects; they run often.
- Split a large view into small views so SwiftUI redraws less.

## Identity and lists

- Identity decides whether SwiftUI keeps or resets a view's state.
- `ForEach` needs stable identifiers; use the record id, never an index for data that can change order and never a fresh `UUID()` per render.
- Do not use `AnyView` to hide differing types; use `@ViewBuilder`, `Group` or enums so the type structure stays visible.
- Use a lazy container for long lists and load pages from the model.

## Navigation

- `NavigationStack` with a path value holds the whole stack as data.
- Register `navigationDestination(for:)` once per type.
- Put a typed route enum or `NavigationPath` in a router model so tests and deep links can set it.
- A deep link parses to a path and sets it; validation of the link is in `mobile-architecture`.
- Check the `NavigationStack` page for behaviour in the deployment target.

## Persistence

- SwiftData builds on Core Data's persistence with Swift macros and optional sync across devices; whether its features suit the app depends on the deployment target and what the team already runs.
  Compare using the pages in [sources.md](sources.md) and check current documentation.
- Core Data stays a valid choice for projects already using it or needing features SwiftData lacks; do not migrate for fashion.
- Keep persistence behind a protocol or an actor so views and models do not import it.
- Secrets (tokens, keys) go in the Keychain, not in the database or user defaults.
  Keychain item accessibility choices and sharing rules are in `mobile-architecture` for the cross-platform view and in the Keychain Services page for the API.

## Background tasks

- The BackgroundTasks framework schedules work the system runs at a time it chooses.
- Register handlers at launch, schedule requests, set an expiration handler and finish the task by calling completion.
- Never depend on the task running at a particular time; handle its absence.
- Check current documentation for the task types and their limits.

## Accessibility

- Add `accessibilityLabel` to controls that have no readable text and `accessibilityHint` sparingly.
- Group a row with `accessibilityElement(children: .combine)` when it reads better as one item.
- Use system text styles so Dynamic Type works; test at the largest accessibility size and let layouts wrap or scroll.
- Test with VoiceOver on a device, plus the Accessibility Inspector.
- Do not convey meaning with colour alone.
