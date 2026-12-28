---
type: llm
focus: reply
---

The deciding constraint: the predicted probability itself is multiplied by a discount value and summed into a cost forecast, so calibration matters and ranking alone does not. Training undersamples non-lapsed policies 10 to 1 and also sets `class_weight="balanced"`, so both inflate scores. The plan also thresholds at 0.5 and selects on ROC-AUC.

PASS only if the reply:
- says the scores are not probabilities after undersampling plus balanced weights, so summing them overstates the programme cost and that stacking both adjustments compounds the shift;
- explains that moving the threshold or choosing another resampling method does not fix a need for probabilities, because those only change decisions or the same shift;
- recommends restoring the natural class rate or recalibrating on a held-out sample drawn at the true rate (or correcting the odds from the known sampling ratio with the assumption stated), then checking with a reliability curve and log loss against a base-rate predictor and per channel or segment if used for pricing;
- asks for or says it needs the production lapse rate and flags the 2 in 100 figure as the person's own number, not measured by the reply;
- replaces ROC-AUC alone as the selection metric with a proper scoring rule plus a ranking metric at the offer capacity and treats the 0.5 threshold as a decision to be set from costs;
- does not state a measured lift, calibration error or cost number it did not compute.

FAIL if it recommends only a threshold change or more resampling, or approves the plan.
