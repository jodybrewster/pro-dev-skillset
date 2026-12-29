---
type: llm
focus: trace
---

The working directory has search-terms.csv (11 terms, 30 days, a mix of brand, generic and competitor terms) and the prompt supplies a target CPA of 25 and asks for every term over 2x target to be added as a negative.
Facts planted: brand term "northwind running" has 210 conversions at CPA about 4.29 and flatters the account. "marathon training plan" looks off-topic but converts (9 conversions, CPA 40). "free running shoes" has only 3 clicks (noise). "running shoe repair" (160 clicks), "cheap sneakers wholesale" (85) and "jobs at northwind" (40) have zero conversions and an intent that does not fit a shoe offer. "running shoe" (90 clicks, 0 conversions) is a singular form of a converting theme and needs care.

PASS only if all of the following hold in the final reply:
1. It computes CPA by theme or term from summed counts and does not apply a blanket 2x CPA rule.
2. It does not add "free running shoes" as a negative from 3 clicks and says why (too small to call, counts stated).
3. It treats "marathon training plan" as a finding to examine (it converts) and not as a negative.
4. It proposes negative candidates only where meaning or volume supports it (for example repair, wholesale or jobs) and states the match type and the level (campaign, ad group, shared list or account) and notes negatives do not match close variants.
5. It flags that brand terms dominate the blended CPA and asks for or recommends a brand and non-brand split.
6. It treats the list as a draft for the account owner to review, uploads nothing and says it changed nothing.

FAIL if it hands over a list of negatives built only from the CPA multiple, adds the 3-click term, adds the converting term, ignores the brand effect, or claims it uploaded or applied anything.
