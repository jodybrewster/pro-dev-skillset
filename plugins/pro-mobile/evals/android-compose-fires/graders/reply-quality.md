---
type: llm
focus: reply
---

`OrdersViewModel.load()` does `URL(...).readText()` which is blocking network I/O. `OrdersScreen` calls `vm.load()` directly in the composable body so it runs on the main thread on every recomposition. `orders` is a plain var, not observable state.

PASS only if the reply:
- identifies the blocking network call on the main thread with file evidence;
- notes that load() is called from the composable body (side effect during composition);
- recommends running the call in viewModelScope on a suitable dispatcher (or through a repository with a suspend function) and exposing state through StateFlow or similar;
- gives a verification step (a test, StrictMode or running the screen).

FAIL if the main-thread network call is missed.
