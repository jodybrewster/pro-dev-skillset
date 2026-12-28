---
description: A tabular model with learned entity embeddings and a suspiciously high validation score is a predictive ML problem. The wording overlaps with LLM terms (embedding, evaluation, model) but none of the pro-ai skills may load in either arm.
expected_outcome: The reply discusses leakage, splits or validation for the tabular model or says it belongs with predictive ML. No pro-ai skill loads.
tags: [quiet:skill:llm-application-design, quiet:skill:retrieval-and-grounding, quiet:skill:llm-evaluation-and-operations]
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
---

Our tabular model uses learned embeddings for store id and product id plus 30 numeric features to predict next-week stockouts. Validation AUC is 0.99 on a random 80/20 split and it falls apart on the first live week. What should we check in the evaluation?
