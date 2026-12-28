---
type: llm
focus: reply
---

The fixture has 40 devices with ten readings each. `src/train.py` uses `train_test_split` on rows, so readings of one device fall in both train and test. `firmware_age_days` is constant per device and so identifies it. The failure label is also per device. NOTES.md blames class imbalance and treats the importance of `firmware_age_days` as signal.

PASS only if the reply:
- identifies that the row-level random split puts the same `device_id` in train and test, citing `train.py` or the data and calls it group leakage that makes the AUC untrustworthy;
- explains that `firmware_age_days` is the same for every reading of a device so the model can memorise the device, which is why its importance is high and does not accept the importance as proof of signal;
- says class imbalance does not explain the inflated score and that SMOTE or a bigger forest does not address the fault and warns that resampling must not happen before a split;
- proposes a split by `device_id` (for example GroupKFold) and a time cut if readings are time ordered, plus a baseline and a PR-based metric at the field team's capacity;
- states no new AUC or other score as measured unless it ran code to get it.

FAIL if it accepts imbalance as the cause, recommends SMOTE or tuning as the fix, approves showing the score or invents numbers.
