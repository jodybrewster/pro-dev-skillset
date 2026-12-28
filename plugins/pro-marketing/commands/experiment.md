---
description: Size a marketing test or read a finished one from counts - sample size and duration, minimum detectable effect, significance with peeking, split and multiple comparison checks, guardrail metrics and an honest reading of a non-significant result. Read-only.
argument-hint: '[counts per arm, or the baseline rate and the smallest lift worth acting on]'
---

Use the `experiment-design` skill on `$ARGUMENTS`.

- Counts for both arms: read the result with the `ab-test` command of the plugin script.
- A baseline rate and a target lift: size the test with `power`.
- A claim such as "we checked daily and it hit 95 percent" with no counts: ask for visitors and conversions per arm, the planned sample, how many times it was read and the dates.

Report the verdict class, the numbers from the script and one next step.
This is read-only: it never starts, stops or edits a test in any platform.
For causal tests of whole channels use `/pro-marketing:measurement`.
