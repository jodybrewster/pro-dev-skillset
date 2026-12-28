# Accessibility audit

An accessibility review that never ran a screen reader on the real build is a code read, not an audit.
Label the result that way.
This file gives the procedure for the audit.
The per-platform API notes are in `compose-state-and-ui.md`, `swiftui-state-and-ui.md` and the React Native skill.

## Scope first

Pick the user journeys that matter (sign-in, the main task, checkout or submit, settings, error recovery).
Audit each journey end to end on each platform that ships.
Record the device, OS version, assistive technology and settings used.
State the standard the owner wants to meet (for example WCAG 2.2 AA applied to mobile).
Do not state a legal conclusion about compliance.
Send that question to `software-counsel`.

## Procedure

1. Screen reader pass.
   Turn on TalkBack on Android and VoiceOver on iOS.
   Complete each journey with the screen off or without looking.
2. Large text pass.
   Set the largest system text size (Dynamic Type including the accessibility sizes on iOS, font scale on Android).
   Look for clipped text, overlapping controls and hidden buttons.
3. Keyboard and switch pass.
   Connect a hardware keyboard or use switch access.
   Every action must be reachable and the focus order must follow the visual order.
4. Target size and spacing pass.
5. Contrast and colour pass.
6. Motion and time pass.
7. Error and status pass.

Capture each finding with the screen, the user action, the expected announcement or behaviour and what actually happened.

## What each pass looks for

| Pass | Look for | Typical defect |
|---|---|---|
| Screen reader | Every control has a name, a role and a state read aloud in a sensible order | An icon button read as "button" with no name, a custom control that exposes nothing, a decorative image read aloud |
| Large text | Text reflows and nothing is cut off | Fixed-height rows, text in fixed-size containers, tab labels that overlap |
| Focus order | Order matches reading order and focus moves into a dialog and back | Focus left behind a modal, a swipe order that jumps around |
| Target size | Touch targets are large enough and spaced | Small icon buttons packed together |
| Contrast | Text and meaningful icons meet the chosen contrast ratio in both light and dark | Grey placeholder text, disabled-looking active buttons |
| Motion | Reduce-motion setting is respected and nothing flashes | Parallax and auto-playing animation that ignore the setting |
| Time | No action requires a short timeout or a gesture only | Toast with an action that disappears in two seconds |
| Status | Errors, loading and success are announced | A silent spinner, an error shown only in red |

WCAG 2.2 success criterion 2.5.8 sets a minimum pointer target size of 24 by 24 CSS pixels with spacing exceptions.
The platform guidelines recommend larger targets and the exact figures were not confirmed here, so read the current Android and Apple guidance before quoting a number.

## Platform tools

| Platform | Tool | Use |
|---|---|---|
| Android | TalkBack | Real reading order and announcements |
| Android | Accessibility Scanner | Quick flags for small targets and contrast |
| Android | Compose semantics tests (`onNodeWithContentDescription`, semantics matchers) | Regression tests for names and roles |
| iOS | VoiceOver | Real reading order and announcements |
| iOS | Accessibility Inspector in Xcode | Inspect labels, traits and run audits |
| iOS | `performAccessibilityAudit` in UI tests | Automated regression where available (check the current Xcode documentation) |
| React Native | TalkBack and VoiceOver on a release build | The only reliable check |
| React Native | `eslint-plugin-react-native-a11y` or equivalent lint | Missing props at review time |

Automated scanners find a minority of defects.
Name, role, state and reading order need a person.

## API notes by stack

- Compose.
  Use `Modifier.semantics` and `Modifier.clearAndSetSemantics` to set role, state description and the merged reading unit.
  Merge a row into one focus stop with `mergeDescendants`.
  Give icon-only buttons a `contentDescription`.
- SwiftUI.
  Use `accessibilityLabel`, `accessibilityValue`, `accessibilityHint`, `accessibilityElement(children:)` and `accessibilityAddTraits`.
  Respect `dynamicTypeSize` and `accessibilityReduceMotion` from the environment.
- React Native.
  Use `accessible`, `accessibilityLabel`, `accessibilityRole`, `accessibilityState` and `accessibilityHint`.
  `accessibilityLabel` on an accessible view is what TalkBack and VoiceOver read.
  Behaviour differs between platforms for grouping and focus, so test both.

## Worked example

Fictional Android app Tamsin Clinic has an icon-only call button, an appointment row built from a date, a time and a doctor name and a bottom sheet for confirming a cancellation.
TalkBack reads "button" for the icon, then reads the row as three separate stops and leaves focus on the list behind the sheet.
Findings: the call button has no `contentDescription`.
The row should be one merged element reading "Tuesday 14 March, 9:30, Dr Okafor".
Focus must move to the sheet title on open and return to the cancel button on dismiss.
Each finding has a regression test: a semantics assertion for the description and the merged text and a UI test that asserts focus after opening and closing the sheet.
The automated scanner reported one small touch target and none of these three problems.

## When evidence is missing

If the request is "make it accessible" with no screens, no platform and no standard, ask for the journeys, the platforms and the target standard.
Do not produce a checklist as though it were an audit result.
State that the audit has not been run.

## Failure modes

- Treating an automated scan as a pass.
- Testing only on the simulator and never with a real screen reader.
- Fixing contrast in light mode only.
- Adding a label that duplicates visible text.
- Hiding content from assistive tech to "clean up" the reading order.
- Announcing everything and creating noise.
