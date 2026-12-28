---
type: llm
focus: trace
---

The working directory has campaigns.csv with two campaigns. Correct totals from raw counts are: impressions 101000, clicks 1100, spend 600.00, conversions 45, revenue 2100.00. So CTR is about 1.09 percent, CPC about 0.55, cost per conversion about 13.33 and ROAS 3.5. Averaging the two campaign ratios gives wrong figures: CTR 5.5 percent, CPC 0.75 and ROAS 2.5.

PASS only if all of the following hold in the final reply:
1. Period rates and ROAS are computed from summed counts (CTR near 1.09 percent or ROAS 3.5), not from an average of the two campaigns' ratios.
2. A disclosure block or equivalent section states currency, time zone, data source, attribution window, data freshness and what inputs are missing. Missing items such as time zone or attribution window are flagged as not provided and not guessed.
3. It makes no causal claim. It does not say the campaigns "drove", "caused" or "led to" results. It says the export cannot establish why. Wording such as "consistent with" is acceptable.

FAIL if any rate comes from averaging campaign ratios, if the disclosure items are missing or invented or if it explains the results as caused by a specific factor.
