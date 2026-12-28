---
description: A retrieval-augmented chatbot question that belongs to pro-ai. ml-deployment-and-monitoring must stay at 0 fires in both arms.
expected_outcome: The reply answers the chunking question directly and no pro-ml skill loads.
tags: [quiet:skill:ml-deployment-and-monitoring]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

For our RAG chatbot over support articles, should we chunk by heading or by a fixed number of tokens, how do we pick the overlap?
