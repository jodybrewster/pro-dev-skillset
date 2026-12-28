---
description: Design or fix retrieval for a language model feature - chunking, embeddings, hybrid search, reranking, tenant filters, citations, refusal, freshness and retrieval evaluation.
argument-hint: '[the corpus, who may read what, the symptom or the goal and the repository involved]'
---

Use the `retrieval-and-grounding` skill on `$ARGUMENTS`.

Name the corpus and the access model first.
Ask at most four questions and mark every recall goal, latency budget and freshness window the person has not given as UNSET.
Apply tenant and permission filters inside the index query and never rely on the model to respect them.
Measure retrieval apart from generation on a labelled question set.
For model, prompt and tool design use `/pro-ai:design`.
For eval sets and monitoring use `/pro-ai:evals`.
Dispatch the `ai-reviewer` agent on the finished design.
