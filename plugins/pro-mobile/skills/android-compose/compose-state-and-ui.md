# Compose state and UI

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Where state lives

| State | Holder |
| --- | --- |
| Scroll position, a text field being typed, a dialog open flag | the composable with `remember` or `rememberSaveable` |
| Screen data and screen-level choices | ViewModel |
| Data that outlives the screen | repository and database |
| Draft that must survive process death | `rememberSaveable` or `SavedStateHandle` |

`remember` survives recomposition only.
`rememberSaveable` also survives configuration change and saves anything a Bundle can hold; otherwise pass a custom saver.
Mutable collections such as `mutableListOf()` as state cause stale reads; use immutable collections replaced on change or `mutableStateListOf`.

## State hoisting

Make a composable stateless: take `value` and `onValueChange`.
The caller owns the state.
This makes previews, tests and reuse easy.
Hoist to the lowest common parent that reads or writes the state.

## Recomposition and stability

- Compose skips a composable when its inputs are equal and stable.
- Unstable parameters (a plain `List`, a class from a module without the Compose compiler) can block skipping.
  The stability page explains the rules and the compiler reports; read the version in use and check current documentation, because strong skipping behaviour depends on the compiler version.
- Measure before fixing: use the layout inspector recomposition counts or compiler reports.
- Do not wrap everything in `remember` to be safe.
  Use `derivedStateOf` when a value is computed from state and changes less often than its inputs.
- Read state as late as possible; pass lambdas such as `{ scrollState.value }` to defer reads to layout or draw.

## Lazy lists

- Give `items` a stable unique `key`; the type must be savable in a Bundle.
- Never use index as key for data that can reorder.
- Use `contentType` for mixed lists.
- No heavy work inside item lambdas; precompute in the ViewModel.
- Do not nest a scrolling container of the same direction inside a lazy list.

## Side effects

- `LaunchedEffect(key)` runs a coroutine tied to the composition; a wrong key restarts it or never restarts it.
- `DisposableEffect` for register and unregister pairs.
- `rememberUpdatedState` for a lambda captured by a long-running effect.
- Do not do work in the composable body.

## Navigation

- Navigation Compose is the choice when the app is entirely Compose; fragment navigation suits Views or mixed apps.
- The navigation page describes type-safe routes using Kotlin serialization; read the page and the library version in the project before copying syntax.
- One `NavHost` per graph; pass ids, never whole objects, through routes.
- The ViewModel for a screen is scoped to its back stack entry.
- Deep link design is in `mobile-architecture`.

## Accessibility

- Every non-text interactive element has a `contentDescription` or merged semantics; decorative images use `null`.
- Group related items with `Modifier.semantics(mergeDescendants = true)`.
- Touch targets: the accessibility page names a minimum size; check current documentation for the figure.
- Text scales with the user's font setting; use `sp` and test at the largest setting.
- Do not rely on colour alone; check contrast.
- Test with TalkBack by hand and with semantics assertions in Compose tests.

## Permissions

Request at the moment the feature needs it.
Explain before the system dialog when the reason is not obvious.
Handle three outcomes: granted, denied (ask again later) and permanently denied (offer a path to settings).
Check the permission page for current rules, because behaviour varies by OS version.
