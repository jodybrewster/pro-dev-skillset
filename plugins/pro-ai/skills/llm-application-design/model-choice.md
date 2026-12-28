# Model and provider choice

Pick the model after the task and a small eval set exist.
A choice made earlier is a guess with a brand name on it.

## What to decide

1. Quality on this task.
   Run two or three candidates on the team's own examples with the same prompt budget and score them with the rubric from `llm-evaluation-and-operations`.
   A public benchmark says how a model did on someone else's task.
   Do not quote benchmark scores as evidence.
2. Latency.
   Measure time to first token and time to last token on your prompts at your concurrency.
   A fast model on a short test prompt says little about a long production prompt.
3. Cost per request.
   Estimate it, label it as an estimate and write the assumptions beside it: average input tokens, average output tokens, requests per day, cache hit share and retry share.
   Read the price page on the day you estimate and date it.
   Prices change, so the estimate carries a "checked on" date and is redone before a budget is signed.
4. Context window.
   Check the current documentation for the limit and for how the provider counts tokens.
   A long window does not mean the model uses all of it equally well, so test with your own long inputs.
5. Data residency and privacy.
   Read the provider's data processing terms: where data is processed, whether prompts are retained, whether they train models, whether a zero-retention option exists and what it covers.
   Do not state a compliance conclusion.
   Send the question to the person who owns legal and privacy review.
6. Fallbacks.
   Decide what happens on a timeout, a rate limit, an outage or a refusal.
   A second provider needs its own prompt tuning and eval run, so a fallback that was never evaluated is a hope.

## Table to fill in

| Criterion | Candidate A | Candidate B | Evidence |
|---|---|---|---|
| Score on the team's eval set | | | run id and date |
| p50 and p95 latency on real prompts | | | measured |
| Cost per request | | | estimate with assumptions |
| Data terms reviewed | | | link and date |
| Structured output and tool support needed | | | provider docs, date |
| Fallback | | | evaluated or not |

Leave a cell UNSET when there is no evidence.

## Cheap routes to the same quality

- Try a smaller model on the easy share of traffic and keep the larger one for the hard share.
  The split rule must itself be evaluated.
- Shorten the prompt and trim context before paying for a bigger model.
- Cache stable prefixes where the provider supports it. Check the current rules for how caching is billed.
- Use batch endpoints for work nobody waits on.

## Switching later

Pin the model version in config, never in code paths scattered over the repo.
Before switching, run the eval set on both and compare per category, because an average can hide a regression on a rare but costly case.
Provider deprecation notices come with dates: keep a note of the dates and who owns the migration.

## Difficult cases

- The team has no eval set yet.
  Write 30 real examples first, even rough ones.
  Until then, state that the choice is provisional.
- The cheapest model is good on average and bad on one customer segment.
  Report per segment and decide with the product owner.
- Two providers tie on quality.
  Choose on data terms, portability of the prompt and structured output behaviour, then on cost.
