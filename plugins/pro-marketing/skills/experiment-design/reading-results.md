# Reading a test result honestly

Run `ab-test` first.
Then read the flags in this order.

## 1. Sample ratio mismatch

If the split differs from the plan more than chance allows (the script flags p below 0.001), stop.
Causes: a redirect that drops some visitors in one arm, a bot filter applying unevenly, a slow variant losing visitors before the tag fires, assignment by a trait, a platform that favours one ad.
A lift measured on a broken split cannot be corrected: fix the cause and rerun.
Do not "adjust" the counts.

## 2. Peeking and early stops

A fixed-horizon p-value is valid for one look at a sample size chosen in advance.
Reading it repeatedly and stopping at the first value under 0.05 raises the overall false positive rate: roughly 8 percent at 2 looks, 14 percent at 5, 19 percent at 10 and 25 percent at 20 (checked by simulation).
The remedy is not a lower p-value alone.
It is a plan: either one read at the planned size or a sequential bound fixed before the start.
If looks were unplanned, say the true bar is unknown and the result is a signal to keep running, not a decision.
Never recommend stopping early because the result "looks significant".
Stopping early for harm (a guardrail clearly breached) is acceptable and needs a stricter reading of the guardrail instead.

## 3. Multiple variants and metrics

Each extra comparison is another chance to see a fluke.
Five variants against one control at 0.05 each give about a 23 percent chance of at least one false winner.
Use the `--comparisons` option to apply a Bonferroni bar (alpha divided by comparisons) and say that it is conservative.
Metrics are the same: pick one primary metric before the test.
A secondary metric that turns significant while the primary does not is a hypothesis for the next test.
Segments sliced after the fact (a device, a country) are hypotheses too.

## 4. Guardrails

A guardrail is a metric that must not get worse: refund rate, unsubscribe rate, page load, lead quality, revenue per visitor.
Read it with a looser bar than a win, because missing a harm costs more than missing a gain.
A win on conversion rate with a worse revenue per visitor is a loss.
Where the guardrail takes weeks to appear (lead quality, retention), say the test cannot yet clear it.

## 5. Not significant

State the lift the test could have detected at this size (the script reports it).
"No difference" is only supportable when that detectable lift is below the lift that mattered.
Otherwise the result is "inconclusive: effects up to X percent cannot be ruled out".
The decision then follows the cost of being wrong: ship if the change is cheap and safe, hold if it is costly.

## 6. Significant but check

- The interval, not just the p-value: a significant lift with an interval from 0.05 to 1.65 points is real but uncertain in size, so plan for the low end.
- Novelty and primacy: a new design often bumps early and fades.
  Compare week 1 with week 2 if the test ran long enough.
- Weekday coverage: the test must cover whole weeks.
- Seasonal events or promotions during the test, in either arm only if assignment is not simultaneous.
- Repeat visitors and shared devices make the p-value too small, because the units are not independent.
- Winner's curse: the measured lift of a selected winner is biased upward, so expect less in rollout.

## 7. Platform tests

Ad platform split tools report their own confidence figures.
Treat a platform "winner" the same way: ask for counts, the planned budget and duration, whether it was stopped early and how many variants ran.
A platform that picks a winner automatically before the planned end has made the peeking decision for you: say so.

## Verdict classes

| Class | Conditions |
|---|---|
| VALID WIN or LOSS | planned sample reached or a pre-set sequential bound crossed, split check passes, guardrails hold, whole weeks covered |
| NOT SIGNIFICANT | planned sample reached, bar not crossed: give the detectable lift |
| KEEP RUNNING | below planned sample or looks unplanned and the bar not met after adjustment |
| DO NOT READ | split mismatch, a tracking difference between arms or an assignment fault |
| CANNOT TELL | counts, plan or dates missing: list what to bring |
