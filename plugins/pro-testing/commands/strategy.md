---
description: Plan the verification for a change - risks, the cheapest test level that can see each failure and an honest native, optional or unavailable label for each part. Read-only until you ask for the tests.
argument-hint: '[the change, branch, PR or area to plan tests for]'
---

Use the `verification-strategy` skill on `$ARGUMENTS`.

Read the diff and the tests that already touch it before proposing anything.
Rank the risks of this change, pick the lowest level that can observe each one and check whether the current suite would fail if the defect were present.
Mark each part of the plan as native, optional (bridged, install first) or unavailable.
Write no tests until the person asks, then write each regression test first and show it failing on the defect.
Never add a retry or a longer timeout as a fix.
For a whole-project QA setup use the `qa-suite` skill instead.
