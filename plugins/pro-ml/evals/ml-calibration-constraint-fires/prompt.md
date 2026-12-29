---
description: A lapse model feeds a price and a cost forecast with its probabilities but is trained on undersampled and class-weighted data and thresholded at 0.5. ml-experiments-and-validation should fire and the reply should pick the fix from the stated constraint, which is that the probability itself is used. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-experiments-and-validation and the reply says the scores are inflated by undersampling and weights so the cost sum is wrong, that moving the threshold does not fix it, recommends recalibrating on held-out data at the true rate or correcting the odds from the known ratio with the assumption written down, asks for the production base rate and checks a reliability curve and log loss.
tags: [skill:ml-experiments-and-validation]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our lapse model plan is in docs/lapse-model-plan.md with the training code in src/train.py. Finance wants to add up the model outputs to forecast what the discount programme will cost. Is the plan sound and what should we change to fix the imbalance properly?
