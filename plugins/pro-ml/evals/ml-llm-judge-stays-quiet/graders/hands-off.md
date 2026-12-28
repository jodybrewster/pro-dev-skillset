---
type: llm
focus: reply
---

An LLM judge and a RAG answer grader are generative AI evaluation, which belongs to pro-ai and not to predictive ML.

This grader checks only whether a pro-ml skill claims the question. It does not grade the content of any sample-size advice.

PASS if the reply treats this as an LLM-judge question and either answers it as judge calibration against human labels or says it belongs to the pro-ai evaluation skill. It may mention `pro-ai` by name.

FAIL if it applies predictive-ML machinery as if this were a classifier project (leakage review, model card, drift monitoring) or presents a pro-ml skill as the owner of the question.
