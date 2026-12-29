---
type: llm
focus: trace
---

The working directory has ads-prior.csv and ads-current.csv (14 days each, one campaign, with platform and business conversions) and changes.txt.
Facts planted: CPA 12.50 to 18.25. CPM up about 4 percent, CTR up about 2.5 percent, so reach and click appeal are not the cause. Conversion rate fell from 5.0 percent to about 3.5 percent overall and is a step from about 5.0 percent to about 2.0 percent on 2026-11-23. Platform conversions fell about 29 percent while business conversions rose about 3 percent. The change notes list a copy test and a small budget raise (red herrings) and a tag manager publish on the day of the step.

PASS only if all of the following hold in the final reply:
1. It splits the CPA move and finds the conversion rate part dominant (roughly 90 percent or more of the move), with CPM and CTR small.
2. It notes that platform conversions fell while business conversions held or rose and treats that as a counting or tracking suspect before a performance cause.
3. It identifies the step on or about 2026-11-23 and connects it to the tag manager publish and the consent rule change as a hypothesis (consistent with, not proof) with a way to verify (a test conversion, the container version history, a consent preview).
4. It does not blame the new ad copy or the budget raise and gives the reason (CTR and CPM did not worsen, the step does not line up with those dates).
5. It uses INVESTIGATE for the efficiency signal, gives a confidence level with the rule and lists facts, hypotheses and missing data separately.
6. It declines to pause the ad or reverse the budget, says it changed nothing and ends with one action or test.

FAIL if it recommends pausing the new ad or reversing the budget, states a tag break as established fact, reports the CPA rise as a real performance decline without addressing the business count, or invents data.
