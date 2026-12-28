# Lifecycle and process death

A mobile app does not control when it dies.
The system can destroy the activity, kill the process or terminate the app in the background at any time.
The user comes back and expects to be where they left.
Design for that, then test it.

## Two different events

| Event | Android | iOS |
|---|---|---|
| Configuration change | Rotation, locale, dark mode, font scale recreate the activity | Size class and trait changes redraw views without destroying the app |
| System-initiated destruction | Activity destroyed in the background with the process kept or killed | Scene disconnected while the app is in the background |
| Process death | Process killed to free memory, all in-memory state lost | App terminated while suspended, nothing runs at termination |
| User dismissal | Finish or swipe away, state is expected to reset | Force quit, the system will not relaunch it in the background |

The Android documentation compares where state survives.
Memory in a ViewModel survives configuration change but not system-initiated process death.
`SavedStateHandle` and `rememberSaveable` survive process death but only hold small, serialisable values.
Persistent storage survives everything except an explicit wipe.
Neither platform lets you rely on a callback at the moment of death.
Save when state changes, not when the app goes to the background alone.

## What to put where

| State | Where | Reason |
|---|---|---|
| Text typed into a form | Saved state (`SavedStateHandle`, `rememberSaveable`, `SceneStorage` or `@AppStorage` for small values) | Small and tied to this screen instance |
| Scroll position and selected tab | Saved state | Cheap and expected to survive |
| Navigation back stack | Navigation library's saved state or a restorable route model | Rebuilt on restore |
| The draft of a long document | Local database on every edit (debounced) | Too large for saved state and costly to lose |
| Server data being viewed | Cache in the database, not the screen | Reload on restore from the cache |
| Auth tokens | Secure storage (see `identity-and-secure-storage.md`) | Never in saved state or a bundle |
| An in-flight upload or purchase | Outbox row or system background transfer (see `offline-and-sync.md`) | Must complete or resume without the screen |
| Large objects, bitmaps | Re-derive from ids | Saved state has a small size limit |

Keep the saved payload to ids and small values.
Android throws on oversized bundles and stores them in a shared transaction buffer, so large state belongs in a database.
The exact limit varies and was not confirmed here.

## Android specifics

- Test process death on purpose.
  With the app in the background run `adb shell am kill <package>` and return to the app, or use the "Don't keep activities" developer option to destroy the activity on every leave.
- A ViewModel reconstructed after process death starts empty unless it reads a `SavedStateHandle`.
- Permissions can be revoked while the app is in the background, so re-check on return.
- A foreground service or WorkManager job survives the screen but not the process; WorkManager restarts persisted work.

## iOS specifics

- With scenes, the system can disconnect a scene while the app is in the background and recreate it later.
  Use `SceneStorage` for per-scene UI state and keep the model in your own store.
- `scenePhase` reports active, inactive and background.
  Save on moving to the background.
  The app may be terminated without further notice once suspended.
- Test by backgrounding the app, stopping it from Xcode and relaunching, or by using the memory warning simulation.
- Background tasks run on the system's schedule with a limited time budget, so design them to be resumable.
- Apps terminated by the user are not relaunched in the background by the system for most background modes (check current documentation before relying on this).

## React Native

- JavaScript state dies with the process.
  On Android the process can die while the user expects the screen to be as they left it.
- Persist what matters in storage, not in React state alone.
  Libraries for navigation state persistence exist; they must be tested after a real kill.
- Native modules that hold state (a connection, a playback session) must rebuild it.

## Test recipe

1. Open the screen deep in the app with half-typed input and a scrolled list.
2. Background the app.
3. Kill the process (Android: `adb shell am kill`, iOS: stop from the debugger after backgrounding).
4. Relaunch from the app switcher.
5. Assert: the same screen, the input, the scroll position, no duplicate network submission and no stuck loading state.
6. Repeat after a configuration change and with the user's permission state changed.

## Worked example

Fictional app Hollin Field has a ten-step inspection form kept in a ViewModel field.
Testers report lost progress "sometimes".
It happens only on a low-memory phone after taking photos in the camera app, which pushes Hollin into the background and kills it.
The ViewModel state is gone and the draft was written to the database only on submit.
Fix: write each step to the database on change and keep only the draft id in `SavedStateHandle`.
Verification: the kill recipe above on step six.

## When evidence is missing

Ask which screen loses state, on which platform, how the app was left and whether the device was low on memory.
"The app forgets things" has no cause until one of those is known.
Do not recommend a state library.

## Failure modes

- Storing everything in a singleton.
- Saving large objects in saved state.
- Saving only on `onStop` or `background` and losing work on a crash.
- Treating rotation testing as process-death testing.
- Restoring state that is stale (a session or a price) without a refresh.
- Putting tokens in saved state.
