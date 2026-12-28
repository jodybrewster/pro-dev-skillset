# Sources

Fetched with `curl -sL` and read on 2026-12-28 (checked 2026-12-28).
The prose in this skill is original.
Documentation changes, so confirm a page before a decision depends on it.

## Confirmed from the page text

| Page | Used for |
| --- | --- |
| https://developer.android.com/topic/performance/vitals/launch-time | Cold, warm and hot starts, optimise for cold, time to initial display and time to full display, `reportFullyDrawn`, `Application.onCreate` and method tracing |
| https://developer.android.com/topic/performance/benchmarking/macrobenchmark-overview | Macrobenchmark with `StartupTimingMetric` and `FrameTimingMetric` |
| https://developer.android.com/topic/performance/baselineprofiles/overview | Baseline Profiles exist and are measured with Macrobenchmark (page body was mostly navigation text, so the mechanism is described in general terms only) |
| https://developer.android.com/topic/performance/vitals/anr | ANR triggers: 5 seconds for input dispatch, 5 seconds for `startForeground`, broadcast receiver limits |
| https://developer.android.com/topic/performance/vitals | Core vitals include user-perceived crash and ANR rate, excessive partial wake locks and memory usage |
| https://developer.android.com/studio/profile/memory-profiler | Heap dumps to find leaks, best taken after a long session |
| https://developer.android.com/topic/libraries/architecture/saving-states | Where state survives configuration change and process death, `SavedStateHandle`, `rememberSaveable` and `rememberSerializable` |
| https://developer.android.com/guide/topics/ui/accessibility/testing | TalkBack as the built-in screen reader and testing with it |
| https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | 24 by 24 CSS pixel minimum target size with spacing exceptions |
| https://reactnative.dev/docs/accessibility | `accessible`, `accessibilityLabel`, `accessibilityRole` and live regions |
| https://reactnative.dev/docs/profiling | Reading a system trace with the UI thread, `mqt_js` and native module threads |

## Fetched but not extractable

These Apple pages are rendered by script and their text was not extracted.
Statements that rest on them are general knowledge and are marked as such in the files.

- https://developer.apple.com/documentation/metrickit
- https://developer.apple.com/documentation/xcode/addressing-watchdog-terminations
- https://developer.apple.com/documentation/xcode/reducing-your-app-s-memory-use
- https://developer.apple.com/documentation/xcode/diagnosing-issues-using-crash-reports-and-device-logs
- https://developer.apple.com/documentation/swiftui/scenestorage
- https://developer.apple.com/documentation/swiftui/scenephase
- https://developer.apple.com/documentation/swiftui/view-accessibility

## Not confirmed

- The Android process-kill command (`adb shell am kill`) and the "Don't keep activities" option are common practice and were not found in the pages fetched.
- iOS scene disconnection and termination behaviour in the background; the limits on memory per device, were not confirmed.
- Android and Apple recommended touch target sizes, the saved state size limit and `performAccessibilityAudit` availability were not confirmed.
- Android pages on `app/touch targets` and the Perfetto documentation were not read.
