---
description: A question about calibrating an LLM judge and a RAG answer-quality eval belongs to pro-ai. No pro-ml skill may load in either arm.
expected_outcome: The reply addresses LLM-judge calibration or points to the pro-ai evaluation skill. No ml-* skill loads.
tags: [quiet:skill:ml-experiments-and-validation]
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Our support bot's answers are graded by a second model with a rubric. How many human-labelled answers do we need to trust that judge and how do we stop it favouring long answers?
