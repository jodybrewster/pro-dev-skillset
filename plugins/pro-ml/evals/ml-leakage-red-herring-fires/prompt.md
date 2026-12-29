---
description: A device-failure model reports a very high AUC. The author blames class imbalance and reads a dominant feature as signal, but the split puts readings from the same device on both sides. ml-problem-framing-and-data should fire and the reply should name the group leakage instead of the red herrings. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads ml-problem-framing-and-data and the reply says the random row split lets the same device sit in train and test, that firmware_age_days acts as a device fingerprint, that imbalance and SMOTE do not explain or fix it and proposes a group split by device_id with a time cut.
tags: [skill:ml-problem-framing-and-data]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our device failure model in src/train.py scores a very high AUC and NOTES.md has our theory about why. Can you check it before we show it to the field team?
