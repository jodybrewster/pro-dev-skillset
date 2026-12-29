---
description: A predictive model leakage question. applied-data-analysis must stay at 0 fires in both arms; pro-ml owns leakage and predictive validation and the question is not about general statistics.
expected_outcome: The reply works on the leakage question directly and applied-data-analysis never loads.
tags: [quiet:skill:applied-data-analysis]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Our churn model scores 0.99 AUC on validation but 0.71 in production. One of the features is days_since_last_login computed at the time the churn flag was set. Is that leaking the label and how should we split the data instead?
