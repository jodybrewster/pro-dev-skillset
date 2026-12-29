# Diagnosing retrieval quality

Use this when a retrieval-backed answer is wrong, incomplete or unstable and nobody yet knows which stage failed.
The rule is to localise the fault before changing anything.
A RAG answer passes through six stages: ingestion, chunking, indexing, query handling, ranking and answer generation.
Changing the embedding model because the answer was wrong, when the passage was never indexed, costs a week and fixes nothing.

## Step 1: sort each failing example into one of four buckets

Take 20 to 30 failing questions, not one.
For each, find the passage a human would use to answer it (the gold passage) and look at the retriever output for that question.

| Bucket | What you see | Stage that failed |
|---|---|---|
| A. Not in the corpus | The source document was never ingested, was dropped by a parser or was filtered out by metadata | Ingestion or filters |
| B. In the corpus, not retrieved | The gold passage exists in the index but is absent from the top k for the question | Chunking, indexing, query handling or ranking |
| C. Retrieved, ignored or misused | The gold passage is in the context the model saw and the answer still contradicts or omits it | Context assembly or generation |
| D. The corpus is wrong | The retrieved passage is stale, contradicted by a newer document or itself incorrect | Content, freshness or source authority |

Count the buckets.
A fix aimed at B does nothing for an A-heavy failure list.
If you cannot find a gold passage for a question, label it "no gold passage" and treat it as an ask for the content owner, not as a retrieval defect.

## Step 2: evidence to collect per bucket

Bucket A:

- The ingestion log for the source document and its parse output.
  Tables, scanned PDFs, slide decks, page headers and text inside images are the usual casualties.
- The chunk count per document.
  A 40-page manual that yields three chunks was truncated.
- The metadata filters applied at query time.
  A default filter on language, date, product or tenant can exclude the right document silently.

Bucket B, in this order:

1. Run the exact question against the index and note the rank of the gold passage, or "not in top 50".
2. Run a keyword query built by hand from the gold passage.
   If the lexical search finds it and the vector search does not, the embedding misses exact identifiers, codes or rare terms.
   That points to hybrid search, not a bigger embedding model.
3. Embed the gold passage and the question and read the similarity.
   A gold passage with a low score against a faithful question usually carries too much unrelated text.
   Look at the chunk: a 1,500-token chunk about five topics embeds as a blur of all five.
4. Rewrite the question the way the document phrases it.
   If the rewritten question retrieves the passage, the problem is vocabulary mismatch between how users ask and how authors write.
   Query rewriting, a synonym map or hypothetical-answer embedding are candidates; test each.
5. Read what sits in ranks 1 to 5.
   Near-duplicates of one passage crowd out diversity.
   Older versions of the same page crowd out the current one.

Bucket C:

- Print the exact prompt the model received, in order.
  A gold passage at position 14 of 20 in a long context is a placement problem.
  Published work on long contexts reports that models use information in the middle of a long input less reliably than information at the start or end (see [sources.md](sources.md)).
  Test your model on your own prompts before acting on that.
- Check truncation.
  Context assembly code that cuts at a token budget can drop the gold passage after it was retrieved.
- Check whether two retrieved passages disagree and the model picked one.

Bucket D:

- Date, version and owner of each retrieved passage.
- Whether the index holds several versions of one document and whether retrieval prefers the current one.

## Step 3: measure retrieval alone before and after any change

Build a labelled set of questions with gold passage ids.
Report recall at k, the rank of the first gold passage and hit rate per question type.
Use the same set to compare the baseline and the candidate, with the index version and date written beside the numbers.
Generation quality is a separate measurement on top of retrieval.
If you only measure the final answer, a retrieval gain and a prompt change cancel each other out and you learn nothing.

## Decision table: which fix for which finding

| Finding | First fix to try | What would change your mind |
|---|---|---|
| Gold passage never ingested | Fix the parser or the source connector | A parser fix that still produces unreadable text means the source needs conversion at the origin |
| Exact identifiers, error codes or names missed | Hybrid search with a lexical leg | Lexical leg returns the same misses, so the text is not in the chunk |
| Question and document use different words | Query rewriting or a domain synonym list, then retest | Rewrites that raise recall on the labelled set but add latency the budget forbids |
| Chunks too broad or split mid-argument | Re-chunk from document structure with a small overlap | Recall unchanged after re-chunking, so look at ranking |
| Gold passage in top 50 but not top 5 | Rerank a wider candidate set and pass fewer passages | Reranker latency over budget, so reduce the candidate set and measure the loss |
| Duplicates fill the top results | Deduplicate at index time or diversify at query time | Duplicates are legitimate separate versions, so filter by version |
| Gold passage retrieved but ignored | Fewer, better passages and a prompt that names the source of each | A prompt change that helps one question type and hurts another |
| Retrieved text is stale | Freshness metadata and a filter or boost for current versions | No reliable date on the sources, which is a content-owner problem |

Change one thing at a time and re-run the labelled set.
Two changes at once give one number that you cannot attribute.

## Red herrings to avoid

- A single bad answer is not a finding.
  One example fits many causes.
- "The embedding model is weak" is a conclusion, not evidence.
  It is the least likely cause when the lexical leg also misses, because then the text is not in the chunk.
- High recall at 50 does not mean the answer pipeline works.
  The model sees only what you pass.
- A strong similarity score does not mean a correct passage.
  Scores are not calibrated across queries, so a fixed threshold needs its own evaluation.
- Adding a reranker on top of a corpus that lacks the answer raises nothing.

## What to ask when evidence is missing

If there is no labelled set and no trace of the retrieved passages, do not recommend a fix.
Ask for five failing questions with the expected source document for each and a trace of what the retriever returned.
Say what you would check first and why and label any ranking of likely causes as a hypothesis.

## Worked example

Fictional company Wrenfield Lettings runs an assistant for letting agents over its lease clause library and regional guidance notes.
Complaint: "it quotes the wrong notice period".
The team's first idea is a larger generation model.
Twenty-two failing questions sorted: 12 in bucket D, 6 in bucket B, 4 in bucket C.
The twelve D cases share one cause.
The index holds the 2023 and the 2025 edition of each regional guidance note with no effective date and the older edition ranks first because it is longer and repeats the question's terms.
Changing the model does nothing for that.
Of the 6 B cases, users wrote "end the tenancy early" where the notes say "break clause".
Rewriting the question with the document's term put the gold passage at rank 1 in 5 of the 6.
The four C cases show the gold passage retrieved at rank 5 and then cut by a context budget that stopped after the fourth passage.
Fix order: add edition and effective-date metadata and filter to the current edition, add a synonym list for tenancy terms, raise the context budget or pass fewer and better passages, then re-measure recall at 5 and the hit rate per question type on the 22 questions after each change.
The company put the generation model switch on hold until those three changes were measured.
