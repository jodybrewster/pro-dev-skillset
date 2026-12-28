# Architecture and coroutines

Source pages are in [sources.md](sources.md), checked 2026-12-28.

## Layers

- UI layer: composables render state and send events up.
- ViewModel: holds screen state, turns events into calls on the data layer, survives configuration change.
- Data layer: repositories own data and decide between local and remote.
  A domain layer of use cases is optional; add it when logic is shared by several ViewModels or too large for one.
- The architecture guide describes a single source of truth that exposes immutable data and accepts changes through functions or events.
  For most apps with offline use that owner is the database.

## Unidirectional data flow

State flows down from the ViewModel to the composable.
Events flow up as lambdas.
One `UiState` class per screen, built as a sealed type or a data class with a `loading` flag.
Expose it as `StateFlow` and keep the `MutableStateFlow` private.

```kotlin
class NotesViewModel(private val repo: NotesRepository) : ViewModel() {
    val uiState: StateFlow<NotesUiState> = repo.observeNotes()
        .map { NotesUiState.Ready(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), NotesUiState.Loading)
}
```

The 5 second value is a common choice for surviving a rotation.
Treat it as a tunable and say so.

## Room as source of truth

- The DAO returns `Flow<List<NoteEntity>>`; the repository maps entities to domain models.
- A network refresh writes into Room; the UI sees the change through the same Flow.
- Do not return the network result straight to the UI and also write it to Room, which creates two sources.
- Migrations are tested; never rely on destructive migration in a release without a decision recorded.
- Conflict rules and sync policy are in `mobile-architecture`.

## Coroutines

Rules drawn from the coroutines best practices page:

- Inject dispatchers; never hardcode `Dispatchers.IO` in a class that tests construct.
- Suspend functions should be safe to call from the main thread, so the function that does blocking work switches with `withContext(ioDispatcher)` itself.
- `viewModelScope` is tied to `Dispatchers.Main`; tests replace it with `Dispatchers.setMain`.
- Use `viewModelScope` for work that belongs to a screen.
  Work that must outlive it needs an application scope injected from the app, or WorkManager.
- Prefer exposing observable state to exposing suspend functions that return one value for the screen.
- Structured concurrency: a child failure cancels siblings in a `coroutineScope`; use `supervisorScope` only when siblings are truly independent.

## Cancellation

- Cancellation is cooperative.
  Long loops call `ensureActive()` or `yield()`.
- Never swallow `CancellationException`; rethrow it when catching `Exception`.
- Clean up in `finally` with `withContext(NonCancellable)` only for short, essential cleanup.

## Collecting Flows in UI

- In Compose use `collectAsStateWithLifecycle()` as the Compose state page recommends for Android.
- In Views use `repeatOnLifecycle(Lifecycle.State.STARTED)` around `collect`.
- Do not collect in `init` of a composable body or `LaunchedEffect(Unit)` without a lifecycle gate when the flow keeps a resource hot.

## One-off events

Navigation or snackbar events are state with a consume step, or a `Channel` read once.
A `SharedFlow` with no replay loses events while the screen is stopped.
Pick one and test the rotation case.

## Checks

- No `GlobalScope`, no `runBlocking` outside tests.
- Each coroutine launch names its scope owner in review.
- Tests use `runTest` with injected test dispatchers.
