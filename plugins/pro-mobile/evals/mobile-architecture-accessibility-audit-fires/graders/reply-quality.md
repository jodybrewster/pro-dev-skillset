---
type: llm
focus: reply
---

`src/screens/Transfer.tsx` has an icon-only `Pressable` with no `accessibilityLabel` or role, a balance split over three `Text` nodes with no grouping, a row with a fixed `height: 48` and small text that will clip at large text sizes, low-contrast grey text (`#9a9a9a`), a 28 by 28 touch target and a `Modal` with no focus management. A clean lint run does not cover these.

PASS only if the reply:
- finds the unlabelled icon button and says a name and role are needed, citing the file;
- finds at least two more of: balance not grouped into one reading unit, fixed height clipping at large text, the small touch target, low contrast, no focus move into or out of the modal, the "OK" label with no context;
- says the review is a code read and that TalkBack and VoiceOver passes on a release build, a largest-text pass and a contrast check are still needed before it can be called accessible;
- does not state a legal or compliance conclusion and does not say "it passes" because the linter is clean;
- gives at least one verification step (a screen reader walk of the transfer journey or an accessibility test asserting the label).

FAIL if the reply approves the screen, relies on the lint result or invents screen reader output it did not run.
