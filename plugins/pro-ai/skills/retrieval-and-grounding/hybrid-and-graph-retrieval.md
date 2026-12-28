# Hybrid, reranked and graph retrieval

## Order of work

1. Keyword search alone, as a baseline.
2. Vector search alone.
3. Hybrid: run both and merge.
4. Add a reranker.
5. Add query rewriting or graph retrieval only if the labelled set still shows a gap.

Measure each step with the same labelled questions.
Keep a step only if recall or answer quality improves enough to pay for its latency and cost.
Those thresholds are UNSET until the owner sets them.

## Hybrid search

- Keyword scoring such as BM25 finds exact terms: part numbers, error codes, names and acronyms.
- Vector search finds paraphrases and related meaning.
- Merge the two ranked lists.
  Reciprocal rank fusion is a common way because it does not need the scores to share a scale.
  Check your store's documentation for a built-in option.
- Apply the same tenant and metadata filters to both legs.
- Retrieve more than you need (a larger k), merge, then cut to the final few.

## Reranking

- A reranker reads the question with each candidate and scores the pair.
  It is slower than the first stage, so apply it to tens of candidates, not thousands.
- Check the latency added at p95 and the cost per query.
- Test on the labelled set.
  A reranker tuned on other domains can help or hurt on yours.
- Provide a fallback when the reranker is down: return the merged order.

## Query handling

- Rewrite a follow-up question into a standalone one using the conversation so far.
- Keep the original question in the log beside the rewrite.
- For broad questions, split into sub-questions only if it helps on the labelled set.
- Route by intent when sources differ, for example policy documents against order records.
  A lookup in a database is better than a vector search for an exact record.

## Metadata filters

- Use filters for tenant, region, product, date range and document type.
- The filter values for access come from the session.
  Filters for convenience, such as product, may come from the question after validation against an allow-list.
- A very selective filter can leave too few candidates.
  Check the store's behaviour and test with the smallest tenant.

## Graph retrieval

Use it when the answer lies in relationships across documents: dependencies, ownership, ancestry, "who reports to whom", "which contracts cite this clause".

- Extract entities and typed edges with a model or rules, store them with their source chunk ids.
- Retrieve by starting from entities in the question, traverse a bounded number of hops and return facts with their sources.
- Extraction is error-prone.
  Sample and check it by hand. Keep a confidence or a review state.
- A graph adds an index to maintain.
  A relational table with foreign keys can be enough.
- Tenant filters apply to nodes and edges.
  A traversal that crosses a tenant boundary is a leak.

## Evaluate retrieval alone

- Recall at k: of the labelled passages, how many are in the top k.
- Rank of the first correct passage.
- Hit rate per question type, per tenant and per language.
- Latency at p50 and p95 and cost per query.
- Report each as measured, with the date and the index version.

## Difficult case

Recall at 20 is high but answers are wrong because the right passage sits at rank 14 and the model ignores the middle of a long context.
Fix: rerank and pass fewer, better passages.
Check on the labelled set whether answer quality rises as the number of passages drops.
