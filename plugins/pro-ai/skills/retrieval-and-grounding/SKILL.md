---
name: retrieval-and-grounding
description: Use when building or fixing retrieval for a language model - "RAG", "retrieval augmented generation", "chunking", "embeddings", "vector search", "vector index", "hybrid search", "BM25", "reranker", "metadata filter", "tenant isolation in the index", "knowledge graph retrieval", "citations", "answer only from the documents", "re-indexing", "recall at k", "groundedness". Covers chunking from document structure, embedding choice, hybrid search, reranking, query-time tenant filters, citations and refusal, freshness and evaluating retrieval apart from generation. Not for picking the model or prompt (llm-application-design), eval sets and monitoring (llm-evaluation-and-operations), choosing a database engine (database-design in pro-database), classic search relevance work with no model or predictive ML (pro-ml).
---

# Retrieval and grounding

## Overview

Retrieval puts the right passages in front of a model so its answer rests on the team's documents.
Most RAG failures are retrieval failures, so the skill measures retrieval apart from generation and treats the access rules of the index as a security boundary.
Provider and library names change fast.
Check current documentation before copying a parameter.

## When to use

- A feature answers from documents, tickets, code, wikis or records.
- Answers are wrong, stale, ungrounded or missing citations.
- An index serves more than one tenant, team or permission group.
- The person is picking chunk sizes, embeddings, a reranker or a vector store.

## When to stay quiet

A CSS change, a plain SQL question, a churn model and "what is RAG" in one line need none of this.
Model, prompt, tool and agent design is `llm-application-design`.
Eval sets, monitoring and cost control are `llm-evaluation-and-operations`.
Which database engine to use is the `database-design` skill in `pro-database` when it is installed.
A feature with no model in it is not covered here.

## Evidence collection

1. Read the repository for ingestion code, chunking, embedding calls, index schema, query functions and any eval set.
2. Name the corpus: formats, size order of magnitude, update rate, languages and who may read which document.
3. Ask at most four questions the files cannot answer: who may see what, how fresh answers must be, what a wrong answer costs and whether questions are lookups or reasoning across documents.
4. Collect 20 to 50 real questions with the passages that answer them.
   Without these, tuning is guesswork.
5. Mark unset targets UNSET: recall goal, latency budget, freshness window.

## Procedure

1. Chunk from the document structure, not a fixed character count ([chunking-and-indexing.md](chunking-and-indexing.md)).
2. Choose embeddings by recall on your own questions, with the language and domain in mind.
3. Start with hybrid search, keyword plus vector, then add a reranker if the labelled set shows gain ([hybrid-and-graph-retrieval.md](hybrid-and-graph-retrieval.md)).
4. Put every access rule in the query as a filter on metadata stored with each chunk.
5. Decide when relationships matter enough for graph retrieval.
6. Build the answer step: cite passages, refuse when the passages do not support an answer ([grounding-and-citations.md](grounding-and-citations.md)).
7. Plan freshness: how a changed or deleted document leaves the index.
8. Evaluate retrieval first with recall at k on the labelled questions, then groundedness of the answers.
9. When answers are already wrong and the failing stage is unknown, sort the failures into not ingested, not retrieved, ignored and stale before changing anything ([diagnosing-retrieval-quality.md](diagnosing-retrieval-quality.md)).

## Decision criteria

- Tenant and permission filtering happens in the index query, always.
  The model is never asked to respect tenancy, because a model can be talked out of a rule.
- Hybrid search beats vector-only for names, codes, identifiers and rare terms.
- Add a component only when the labelled set shows gain.
- A grounded refusal beats a fluent guess.
- Retrieval and generation are measured separately so a fix lands where the fault is.

## Worked example

Fictional company Brackwater Insurance builds a claims-policy assistant for adjusters in three regional business units.
Documents are policy PDFs and internal bulletins.
Region rules differ, so each chunk is stored with `region`, `doc_id`, `version` and `effective_date`.
The query function takes the region from the signed-in adjuster's session and applies it as a filter in the vector and the keyword query.
Chunks follow the heading tree of each policy so a clause stays with its heading.
The team labels 40 real adjuster questions with the clauses that answer them and measures recall at 5 and recall at 20 with vector-only, then hybrid, then hybrid plus a reranker.
The answer step quotes the clause and its policy version. It replies "not found in the current policies" when nothing clears the relevance threshold the team sets from the labelled set.

## Difficult case

Users ask "which of our suppliers are affected if plant X closes?"
Passages about plant X never mention the suppliers, so chunk similarity fails.
This is a relationship question.
Extract entities and edges into a graph or a relational table, retrieve by traversal, then send the facts with their source passages to the model.
Keep tenant filters on the graph too.

## Failure modes to avoid

- A shared index queried with no tenant or permission filter.
- Filtering after retrieval, which leaks through ranking, counts and latency. It also returns too few results.
- Fixed-size chunks that cut a table or a clause in two.
- Changing the embedding model without re-embedding the whole index.
- Vector-only search on part numbers and names.
- Judging the whole system by reading five answers.
- Deleted or superseded documents that stay searchable.
- Citations the model wrote from memory instead of ids the system supplied.

## Verification

- A test queries as tenant A and asserts zero chunks from tenant B, including with adversarial queries naming tenant B.
- Recall at k on the labelled set is reported per retrieval variant with the run date.
- Answers cite chunk ids supplied by the retriever and a test checks they exist.
- A not-found question returns a refusal.
- Deleting a document removes its chunks within the stated freshness window.

## Output

A retrieval design note: corpus and access model, chunking rules, embedding and search choice with measured recall, filter design, citation and refusal rules, freshness plan, the labelled question set and its results.
Record costly choices as an ADR (`/pro-ai-sdlc:adr` or `/pro-ai-sdlc-egm:adr` when one of those is installed; otherwise a decision section in the output).
Dispatch the read-only `ai-reviewer` agent on the result.
