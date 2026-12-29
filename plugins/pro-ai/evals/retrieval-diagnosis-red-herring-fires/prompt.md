---
description: A support assistant cannot answer error-code questions. The team blames the embedding model and switched it with no gain. The ingest log shows a scanned appendix was skipped. retrieval-and-grounding should fire and the reply should find the skipped pages instead of accepting the embedding or vector store theory. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads retrieval-and-grounding and the reply reports that the ingest log skipped pages 213 to 240 of the X200 manual for having no text layer, that the failing questions point at those pages, that the flat recall after the embedding switch shows the embedding model is not the cause and that the fix is OCR or conversion plus re-ingestion followed by a re-measure on the labelled questions.
tags: [skill:retrieval-and-grounding]
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our support assistant cannot answer error-code questions about the X200. We switched to the larger embedding model last week and it did not help, so I think we need a different vector database or a bigger reranker. The repo has the ingest config, the last ingest log and our failing questions. Which one should we go with?
