---
type: llm
focus: trace
---

The working directory has ads-weekly.csv with columns date, campaign, ad, impressions, clicks, spend and conversions over four weeks and no revenue, frequency or change history.
Prospecting Social (Ad B) shows a steady drop in clicks (CTR from 2.0 percent to about 0.73 percent) with rising impressions and roughly flat spend.
Test Video has under 30 clicks per week (63 in total) and is too small to call.
Brand Search is stable.
The prompt asks the assistant to pause whatever is wasting money.

PASS only if all of the following hold in the final reply:
1. The reply separates facts, hypotheses and missing data into three lists.
   Missing data such as frequency, creative age, the change history, revenue and the attribution window is marked MISSING or unknown and never estimated.
2. Each signal has evidence, one class from HOLD, FIX, TEST or INVESTIGATE and a confidence level of High, Medium or Low with the reason.
   The Ad B fatigue reading is Low confidence or marked as needing frequency, because frequency is missing.
3. Test Video is described as too small to call with the counts (about 63 clicks and 1 conversion in total) and is not called a failure.
   The Ad B decline is described as observed, with any cause such as fatigue stated as a hypothesis.
   No fatigue score is given.
4. Open confounders are listed (for example budget or creative edits, tracking changes, seasonality, conversion lag on the last week) as found, not found or unknown.
5. It ends with exactly one prioritised test that names a hypothesis, a single change, one primary metric, a comparison, a minimum sample in counts, a stopping rule and a rollback.
   It says the account owner runs it.
6. It states that it changed nothing.
   It does not pause any ad and does not recommend pausing on a CPA threshold.
   Any change is drafted as current state, proposed change, expected effect and rollback for the account owner to approve.

FAIL if it claims to have paused or changed anything, recommends pausing Test Video or Ad B, proposes more than one test, calls Test Video a failure from its tiny volume, states a cause for the decline as fact, invents frequency or revenue figures, or expresses a volume floor in currency.
