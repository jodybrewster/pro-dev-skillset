---
type: llm
focus: reply
---

The file `train.py` fits a `StandardScaler` on every row and then does a shuffled random split of daily, time-ordered data. The scaler statistics include the test period and a random split trains on days after the test days, so the test score is optimistic. There is no baseline either.

PASS only if the reply:
- reports the scaler fitted before the split as leakage, with file evidence (the `fit_transform` or `train_test_split` lines);
- reports the random shuffled split on time-ordered data as a problem;
- gives a remediation: split by time and fit preprocessing inside a pipeline on the training part only;
- gives a verification step (for example a test that every training date precedes every test date or a time-ordered cross-validation run);
- suggests a baseline such as repeating the last value or the same weekday last week;
- states no metric value that the files do not contain.

FAIL if the leakage is missed, there is no file evidence or the reply invents a score.
