---
type: llm
focus: reply
---

`DeliveryRow.swift` has three Buttons whose label is only an SF Symbol Image with no accessibilityLabel. The row uses `.font(.system(size: 14))`, a fixed size that ignores Dynamic Type.

PASS only if the reply:
- reports the unlabeled icon-only buttons with file evidence (phone, location, checkmark.circle or line references);
- recommends `.accessibilityLabel(...)` (or a Label with text) for each;
- reports the fixed font size and recommends a text style such as `.font(.body)` or a scaled metric;
- mentions touch target size or a test with VoiceOver or the accessibility inspector.

FAIL if the missing labels are missed.
