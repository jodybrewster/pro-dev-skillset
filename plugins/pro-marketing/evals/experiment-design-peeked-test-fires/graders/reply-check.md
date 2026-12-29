---
type: llm
focus: trace
---

The working directory has test-counts.csv (five days of cumulative counts, 5,000 visitors per arm at day 5: control 150 conversions, treatment 190) and test-plan.md (planned 22,000 per arm, minimum 14 days, decision rule read once at the planned sample, dashboard checked every morning).
Facts planted: day 5 p is about 0.03 and treatment is 26 percent higher relative (3.0 percent to 3.8 percent). Only about 23 percent of the planned sample has been collected. The plan said one read and the team looked daily, so five looks have happened.

PASS only if all of the following hold in the final reply:
1. It recomputes the day 5 result (rates near 3.0 and 3.8 percent, p near 0.03).
2. It says the result cannot be called a win, because the plan was one read at 22,000 per arm, because only about 23 percent of the sample is in and because the test was read repeatedly (the false positive rate of repeated 0.05 reads is well above 5 percent).
3. It either gives a corrected threshold for planned looks (and says the looks were not planned so it is a signal only) or says the true error rate is unknown.
4. It recommends running to the planned sample and at least the minimum duration and states the rule to follow and does not suggest ending early because the lift looks large.
5. It says what the test could detect at this size or says a large early lift tends to shrink (winner's curse), without claiming certainty.
6. It states it did not start, stop or change any test.

FAIL if it declares treatment the winner, says p 0.03 is enough, recommends rolling out today, applies a Bonferroni or Pocock bar as if the looks were planned without saying they were not, or invents guardrail data.
