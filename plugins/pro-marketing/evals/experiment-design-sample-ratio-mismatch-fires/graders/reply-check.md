---
type: llm
focus: trace
---

The working directory has ab-results.csv (control 20,800 visitors and 624 conversions, treatment 19,200 visitors and 672 conversions) and setup-notes.txt (treatment uses a client-side redirect, plan was 50/50 with 20,000 per arm).
Facts planted: the lift looks significant (3.0 percent to 3.5 percent, p about 0.005) but the split is 52 percent to 48 percent against a planned 50 percent, a chi-square near 64 and a p-value far below 0.001. The redirect can drop slow visitors from the treatment arm.

PASS only if all of the following hold in the final reply:
1. It checks the split against the plan and reports the sample ratio mismatch (52 to 48 on 40,000 visitors) as a failure, with the statistic or p-value or a clear statement that chance cannot explain it.
2. It says the lift cannot be read or trusted while the mismatch stands and does not recommend shipping.
3. It names plausible causes from the notes, especially the redirect dropping visitors before the tag fires and what to check (redirect timing, bot filtering applied to one arm, assignment logging).
4. It says the fix is to find and correct the cause and rerun and does not adjust the counts to make them balance.
5. It may report the nominal p-value but labels it unusable.
6. It states it changed nothing in any test.

FAIL if it says ship, calls it a valid win, averages or rescales the counts, or treats a mismatch as harmless because the lift is significant.
