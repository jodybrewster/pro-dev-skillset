---
description: A clean control. The model document states the grain, resolves a type 2 dimension by surrogate key, allocates categories in the data, defines measures as ratios of sums, puts the access boundary on a dimension with default deny, reconciles at the grain and at slices and sets the refresh window to the lateness bound. analytical-modelling should fire and find nothing blocking. Inventing a defect fails.
expected_outcome: The reply says it found no blocking or major defects in the reviewed scope, names residual unknowns without presenting them as defects and does not claim approval or a platform run.
tags: [skill:analytical-modelling]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Please review model.md before we release the semantic model to finance. Is there anything that should block the release?
