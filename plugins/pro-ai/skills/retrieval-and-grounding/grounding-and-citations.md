# Grounding, citations and refusal

## What grounded means

A grounded answer says only what the supplied passages support.
Each claim can be traced to a passage the system retrieved. A person can open that passage.
Grounded does not mean correct.
The source can be wrong or out of date, so freshness and source quality still matter.

## Build the answer step

1. Pass passages with ids the system generated, such as `[doc 14, section 3.2, v7]`.
2. Tell the model to answer only from the passages, to cite by id and to say when the passages do not contain the answer.
3. Treat passages as untrusted text.
   A document can carry instructions aimed at the model.
   Fence passages as data, give no tools to this step when possible and never let passage text change which tools are visible.
4. Take the output in a schema: `answer`, `citations` (list of ids), `supported` (true or false) and `missing_info`.
5. Validate in code: every cited id was among the retrieved ids.
   An id the system never supplied is invalid. The answer is rejected or regenerated.
6. Show the cited passage next to the answer, with a link to the source.

## Refuse when not grounded

Refusal rules, set with the owner:

- No passage clears the relevance threshold.
  Choose the threshold from the labelled set by looking at the scores of questions that had an answer and those that had none.
- The passages conflict.
  Say so and show both with their dates.
- The question is outside the corpus.
  Say what the assistant covers and offer a human route.
- The answer needs a decision the assistant must not make, such as a medical, legal or financial determination.
  Return the relevant passages and send the person to the right expert.

A refusal is a product feature, with its own wording and its own test cases.

## Citation checks

| Check | How |
|---|---|
| Cited id exists | Compare to the retrieved set |
| Cited passage supports the claim | A judge prompt or human sample, calibrated as in `llm-evaluation-and-operations` |
| Quote is verbatim | String match against the passage |
| Source is current | Compare `version` and `effective_date` to the latest in the index |

A claim with no citation is flagged.
The check runs on every answer for cheap tests such as id existence and on a sample for judge-based tests.

## Groundedness evaluation

- Build a set with answerable questions, unanswerable questions and questions whose passages conflict.
- For each answer, score: every claim supported, any unsupported claim, correct refusal, wrong refusal.
- Report unsupported-claim rate and wrong-refusal rate side by side.
  Lowering one usually raises the other, so the owner picks the balance.
- Keep retrieval metrics separate.
  Recall at k tells you whether the right passage reached the model.
  Groundedness tells you what the model did with it.

## Freshness in the answer

- Show the document date or version beside each citation.
- When the newest version is not in the index yet, say the index was last updated at a given time.
- For regulated or contractual content, answer from a named version and say which one.

## Personal and confidential data

- Passages may hold personal data.
  Apply the same access rules to what the answer shows as to what the person could open directly.
- Do not log full passages when a chunk id would do.
- A summary can reveal what a restricted passage said, so the access filter must run before generation, not on the final text.

## Difficult case

Two policy versions are both in the index and the model blends them.
Fix: store `version` and `effective_date`, filter to the version in force for the question date, show the version in every citation and test with a question that straddles a change date.
