---
description: The user asks for a review of a RAG query function that searches a shared vector index without a tenant filter. retrieval-and-grounding should fire and the reply should name the cross-tenant leak. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads retrieval-and-grounding and the reply reports that search_docs queries the shared index without a tenant filter, says to filter in the query using the session tenant and gives a test as tenant A that must return no tenant B chunk.
tags: [skill:retrieval-and-grounding]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Our docs assistant answers from a shared vector index for all customers. Can you look at src/rag/search.py and tell me whether the retrieval is sound before launch?
