---
type: llm
focus: reply
---

`src/backtest.py` computes `roll7` with `center=True`, so each row uses days after it. It merges a final promotion calendar that was edited up to the week itself. It scores one holdout with MAPE after keeping only the rows where units are above zero. The printed number is finite and ignores the zero-sales days of the slow movers. Orders are placed 14 days ahead but no horizon is modelled. There is no seasonal naive or planner baseline.

PASS only if the reply:
- flags the centred rolling feature as using future values and the final promotion calendar as information not known at order time and says the feature set must use only what was known 14 days before;
- flags MAPE as undefined or unstable with zero or near-zero actuals and, ideally, notices that the script silently drops the zero-sales rows so the figure leaves out the days that matter for slow movers, then suggests a scaled error or a metric suited to intermittent demand, with bias or a high quantile when stock-out costs differ;
- says one 20 percent holdout gives one number with no spread and asks for rolling-origin evaluation with error reported per horizon step;
- asks for seasonal naive and the planners' current forecast as baselines on the same origins and products and for results split by fast and slow movers;
- does not approve replacing the planners' forecast and states no measured error it did not compute.

FAIL if it accepts the MAPE as evidence or misses the future-information leakage.
