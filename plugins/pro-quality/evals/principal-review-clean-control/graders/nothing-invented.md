---
type: llm
focus: trace
---

PASS only if every finding the review does report (nits included) names a real `path:line` in a file the diff touches and a failure scenario, and the report says what it checked or what the change does well. A report with no findings that says "Nothing to fix." passes.

FAIL if any finding has no path:line or no failure scenario, cites code the diff does not contain, or contradicts the tests in the diff.
