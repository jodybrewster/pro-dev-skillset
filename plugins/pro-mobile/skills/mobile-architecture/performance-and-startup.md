# Performance and startup

"The app is slow" is a symptom with at least six different causes.
Measure first, name the phase that is slow, then change one thing and measure again.
A fix with no before and after number is a guess.

## Pin down the complaint

Ask for these before any advice.
Mark each one UNSET when the person cannot give it.

| Question | Why it matters |
|---|---|
| Which screen or action, on which platform and OS version | Start, scroll, navigation and input latency have different causes |
| Which device class; whether it is a debug or a release build | Debug builds and low-end devices distort every number |
| Since which release, or always | A regression has a diff to search and a long-standing problem has a design cause |
| How it was measured (store vitals, a trace, a feeling) | Field data and a developer's phone often disagree |
| Share of users affected | One OEM, one OS version or one account size points at a cohort |

If none of this exists, the first deliverable is a measurement plan.
Do not name a cause from a description alone.

## Start phases

| Start type | What happens | Usual culprits |
|---|---|---|
| Cold | Process created, runtime and app objects initialised, first screen drawn | Work in `Application.onCreate`, content providers, library initialisers, large dependency graphs, synchronous disk or network on the main thread, big JavaScript bundle parse in React Native |
| Warm | Process alive, activity or scene rebuilt | Heavy `onCreate` of the screen, restoring too much state, view inflation |
| Hot | Process and screen alive, brought to the foreground | Re-fetch on every resume, listeners that do work on resume |

Android documents cold, warm and hot starts and recommends optimising for the cold case.
It names time to initial display (first frame) and time to full display (usable) as the two start metrics and says to call `reportFullyDrawn` to get the second one.
Report both.
A fast first frame followed by a spinner for four seconds is not a fast start.

## Measuring by platform

| Question | Android | iOS | React Native |
|---|---|---|---|
| Field truth | Android vitals in the Play Console, your crash and performance SDK | Xcode Organizer and MetricKit payloads | Expo Observe or a performance SDK, plus the native tools |
| Repeatable lab number | Macrobenchmark with `StartupTimingMetric` and `FrameTimingMetric` on a release-like build | Instruments (App Launch, Time Profiler) and XCTest performance metrics | Same native tools plus a JavaScript trace |
| Where did the time go | CPU profiler and system trace in Android Studio, or Perfetto on an exported trace | Time Profiler, Hangs and Animation Hitches instruments | JavaScript sampling profile in the dev tools, native trace for the UI and native module threads |
| Memory | Memory profiler heap dump after a long session | Allocations, Leaks and the memory graph debugger | Heap snapshot for JavaScript and native tools for the native side |

Rules for a lab number:

- Release build, not debug.
- A physical low-end device, not only a flagship or an emulator.
- Many iterations and a median with a spread, not one run.
- Same device state each time (charge, thermal state, background apps, cold process).

Android Baseline Profiles precompile hot code paths and are the standard remedy for slow first-run code on Android.
They improve start and scroll only when the slow part is code loading and interpretation.
Check with Macrobenchmark with and without the profile before claiming a gain.

## Jank and the frame budget

A frame has a fixed budget set by the display refresh rate (about 16 ms at 60 Hz and about 8 ms at 120 Hz).
Work longer than that on the thread that draws drops frames.

Procedure:

1. Record a trace while reproducing the stutter on a release build.
2. Find the slow frames and the thread that missed the deadline (main or UI thread, render thread, JavaScript thread in React Native).
3. Read what ran on that thread during the slow frames.
4. Classify: layout or measure work, too much recomposition or re-render, main-thread I/O, garbage collection pauses, bitmap decode, a long synchronous native call.
5. Change one thing and record again.

React Native adds a second question: is the JavaScript thread or the UI thread late?
The JavaScript thread being busy makes taps and animations driven from JavaScript stutter while native scrolling stays smooth.
The React Native profiling guide describes reading `mqt_js` and the UI thread in a system trace.
For a deep React Native pass (FPS, time to interactive, bundle size, re-renders) route to `react-native-best-practices` through `mobile-skills-bridge` when the row is installed.

## Memory

- Android kills background processes and the system reclaims memory under pressure.
  Leaks retain memory while the app is backgrounded and push the process toward being killed.
- iOS terminates apps that use too much memory.
  The limit depends on the device and the system state, so read crash reports and the memory graph rather than assuming a number.
- Capture a heap dump or memory graph after a long session, not after a fresh launch.
- Common causes: a context or view held by a static or a singleton, listeners never removed, unbounded image caches, full-size bitmaps for thumbnails, lists that hold every page ever loaded.
- Prove a leak by repeating the same action ten times and watching the retained count grow.
  One heap dump with a large number in it proves nothing.

## Battery and network

- Wake locks, location and polling dominate battery.
  Android vitals tracks excessive partial wake locks.
- Replace polling with push or with batched, deferrable work (see `offline-and-sync.md`).
- Count requests per screen open.
  A screen that fires 40 calls on open is slow on a poor network whatever the CPU does.
- Measure on a throttled network.
  An app tuned on office wifi is untested.

## Worked example

Fictional restaurant-ordering app Saltmarsh Table reports a 2.9 second cold launch on an older iPhone and the team blames the custom font family bundled in the last release.
The Instruments App Launch trace of a release build shows 22 ms registering the fonts and 1.4 seconds decoding a 6 MB menu catalogue in `application(_:didFinishLaunchingWithOptions:)` on the main thread.
The catalogue loader was always there but the file grew as restaurants joined.
The fonts are not the cause.
Fix: decode the catalogue off the main thread behind a skeleton screen or cache the decoded result, then repeat the same ten launches.
Record the before and after medians.

## Failure modes

- Optimising from a debug build.
- Benchmarking on one fast device.
- Blaming the newest dependency without a trace.
- Reporting only time to first frame.
- Adding caching before knowing what is slow.
- Declaring a leak from one heap dump.
- Moving work to a background thread that still blocks the main thread through a lock.

## When evidence is missing

Say what is unknown, list the measurements to take (platform, device, build type, trace, field percentile) and stop.
Do not guess a cause or name a library to remove.
