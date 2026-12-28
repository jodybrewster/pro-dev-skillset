# Concurrency and architecture

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Architecture choices

State the trade-offs and let the team's constraints decide.

| Option | Strength | Cost |
| --- | --- | --- |
| Views with `@Observable` models (MVVM style) | little ceremony, follows what SwiftUI documents for model data | structure is by convention, so it needs review discipline |
| MVVM with protocol-backed services | easy to fake in tests | more types to maintain |
| The Composable Architecture (TCA) or another unidirectional store | one place for state and effects, strong test story for reducers | a third-party dependency and a learning cost for the team |

Do not recommend a framework because it is popular.
Ask what the team already knows and how many people will touch the code.
Whatever is chosen, keep one owner per piece of data and keep side effects out of view bodies.

## Observation

- Mark a model class `@Observable`; SwiftUI tracks the properties a view reads and redraws only for those.
- Do not mix `ObservableObject` with `@Published` and `@Observable` in one type.
- A class holding UI state should be `@MainActor` isolated.

## Swift concurrency

- `async`/`await` for sequential asynchronous steps.
- `async let` and task groups for structured parallel work; child tasks are cancelled with their parent.
- `Task { }` inherits actor context; `Task.detached` does not and needs a reason.
- Cancellation is cooperative: check `Task.checkCancellation()` or `Task.isCancelled` in long loops and let `CancellationError` propagate.
- A `.task { }` modifier on a view is cancelled when the view disappears; prefer it to `onAppear { Task { } }`.

## Actors and isolation

- `@MainActor` for anything that touches UI state.
- A custom `actor` for mutable state shared by several callers, such as a store or cache.
- Awaiting an actor method is a suspension point; state can change between two awaits, so do not assume an invariant holds across one.
- Keep actor methods short and avoid doing long synchronous work inside them, since it blocks other callers.

## Sendable

- Value types with Sendable members are fine to pass between domains.
- A class crossing boundaries must be immutable, internally synchronised or actor isolated.
- `@unchecked Sendable` is a promise the compiler cannot check; require a comment saying what protects the state.
- Adopt stricter concurrency checking gradually, module by module.
  Check current documentation for the language mode and flag names in the toolchain the project uses.

## Data flow

- Views read model state and call model methods.
- Models call services.
- Services return values or throw typed errors; the model maps them to display state.
- A screen's state is a small enum (`loading`, `loaded`, `failed`) rather than three booleans.

## Checks

- No UI mutation outside `MainActor`.
- Every `Task` has an owner or is bound to a view lifetime.
- Each `@unchecked Sendable` has a comment.
- Tests await models directly and use fake services.
