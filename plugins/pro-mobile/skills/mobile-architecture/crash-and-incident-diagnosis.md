# Crash and incident diagnosis

A crash report is evidence about where the process died, not about why.
Work from the cohort and the stack together.
The newest change is the usual suspect and often the wrong one.

## Order of work

1. Make the stack readable.
2. Define the cohort: which versions, OS versions, devices, OEMs, locales and user states crash.
3. Compare the cohort with the population that does not crash.
4. Correlate with releases, flag changes and server changes by time.
5. Form one hypothesis that explains the stack and the cohort.
6. Reproduce or find a discriminating test.
7. Fix, ship behind a staged rollout and watch the same metric.

## Make the stack readable

| Platform | What you need | Symptom when missing |
|---|---|---|
| Android native | R8 or ProGuard mapping file for the exact build | Stack shows single-letter class names |
| Android NDK | Native debug symbols for the exact build | Stack shows raw addresses in `.so` files |
| iOS | The dSYM for the exact build | Stack shows addresses or `???` |
| React Native JavaScript | Source maps for the exact bundle (and the exact OTA update) | Stack shows minified one-line frames |

The mapping must match the build that crashed.
Upload them in CI per build and per OTA update.
A stack symbolicated against the wrong file reads plausibly and misleads.

## Crash classes

| Class | Looks like | First questions |
|---|---|---|
| Uncaught exception (Kotlin, Java, Swift runtime trap) | Exception type and a stack in your code | Which input or state triggers it, is it new in this version |
| Native signal (SIGSEGV, SIGABRT) | Signal and native frames | Which library owns the top frames, is it one device family |
| Android ANR | No crash, but the system reports the app not responding | What did the main thread do in the 5 seconds before |
| Out of memory | Android `OutOfMemoryError` or a kill with no stack, iOS jetsam termination with no crash log in your SDK | What was the memory trend before the kill |
| iOS watchdog termination | Terminated during launch or resume for taking too long | What ran on the main thread at launch |
| React Native JavaScript error | Redbox in dev, an error boundary or a native crash from a rethrown error in release | Is the JavaScript or the native layer the first frame |

An ANR has its own triggers.
Android documents several: no response to input within 5 seconds, a service or broadcast receiver running too long and a foreground service not calling `startForeground` in time.
Read the main thread's stack in the ANR trace and look for a lock, a disk or network call or a binder call.

## Cohorts and red herrings

Cohort analysis separates "the code is wrong" from "one environment is wrong".
Split the crash count by app version, OS version, device model, OEM, free memory, locale, install age and first-run versus returning user.
Divide by the sessions in each bucket so a popular device does not look worse than it is.

| Pattern | Likely meaning |
|---|---|
| Starts at one app version and spreads over all devices | A code or config change in that version |
| One OEM or one chipset family | A vendor-specific system behaviour or a driver issue |
| One OS version | A platform change your code does not handle |
| Only low-memory devices | Memory pressure, OOM or jetsam |
| Only users upgrading from an old version | A migration problem |
| Only after hours or on a date | Time zone, date or server-driven data |
| Only on OTA update group N | The update, not the binary |

The common red herring is the dependency bumped in the crashing release.
Test it by checking whether the crash stack contains that library's frames and whether the crash rate in the cohort changed at the time the library shipped.
A stack that runs through the library does not prove the library is at fault.
It may be the caller passing bad data.

## React Native: native or JavaScript

- A JavaScript exception that reaches no error handler becomes a native crash with a generic message.
  Read the first frames of the JavaScript stack in the report to separate the two.
- An update through EAS Update or any OTA path changes only the JavaScript layer.
  Compare crash rates by update group and runtime version, not only by binary version.
- Bridging mistakes (wrong thread, a null passed to a native module) crash natively with a JavaScript caller in the stack.
- Check that the New Architecture status matches across the cohort (see `new-architecture-and-native-modules.md` in the `react-native-expo` skill).

## Release correlation

- Build a timeline of binary releases, OTA updates, flag changes, backend deploys and third-party SDK changes.
- A crash that starts mid-day with no client release is a server or config change.
- Staged rollouts show the effect as a step at the rollout percentage.
- Check for a change of the crash SDK itself, because a new SDK can change what is counted.

## Stopping a bleed

- Halt the staged rollout.
- Use a remote flag or the kill switch for the failing feature (see `release-readiness.md`).
- A fix needs a new build unless the problem is in JavaScript and the store rules for updates allow the change.
- State the user impact in sessions or users, not percentages alone.

## Worked example

Fictional app Tilbury Transit shows crashes up 3x after version 4.12.
The release bumped a maps SDK and the team wants to revert it.
The crash stack is a native `SIGSEGV` in a media codec library, not the maps SDK.
Split by device: 94 percent of crashes come from one OEM's phones on one OS build and the same OEM was stable on 4.11.
The 4.12 change that touches video is a new short intro clip with a different encoding profile.
Hypothesis: that device family's hardware decoder fails on the new profile.
Verification: play the clip on one such device and ship the old encoding behind a flag for that device family.
Reverting the maps SDK would not have changed anything.

## When evidence is missing

Ask for: the symbolicated stack, the crash count per version and device, the session denominators, the release timeline and whether the crash is a crash, an ANR or a kill.
Without a stack and a cohort, list the hypotheses with the evidence that would separate them and name none as the cause.

## Failure modes

- Reading an unsymbolicated stack.
- Counting crashes without dividing by sessions.
- Blaming the most recent change.
- Mixing ANRs, OOM kills and crashes in one number.
- Ignoring OTA update groups in a React Native app.
- Fixing the symptom with a try and catch that hides the state corruption.
