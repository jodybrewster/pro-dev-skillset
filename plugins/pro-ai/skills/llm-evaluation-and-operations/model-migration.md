# Model migration

Move from one model or provider to another, or to a new version of the same model, without a surprise.
The trigger is usually a deprecation notice, a price change or a quality claim.
Providers publish retirement dates and recommended replacements on their deprecation pages (see [sources.md](sources.md)), so a migration has a deadline you can read before you plan.

A new model is a new dependency with different behaviour on your prompts.
Treat the swap as a change that needs the same evidence as a code change.

## Step 1: inventory what depends on the model

Search the repository and the deployment config for every model id, every prompt file and every place that parses model output.
List for each call site:

- model id and where it is set
- prompt and its version
- output contract: free text, JSON schema, tool calls
- parameters: temperature, top-p, max tokens, stop sequences, reasoning or thinking settings
- features used: structured output mode, tool choice, streaming, caching, batch, vision, long context
- downstream consumers that parse or branch on the output
- eval coverage: the set that exercises it, or none

Call sites with no eval coverage cannot be migrated safely.
Write a set for them first, even a rough one of 30 real examples.

## Step 2: read the differences, do not assume them

Read the new model's documentation and the migration notes for:

- parameter changes: removed, renamed or fixed sampling parameters, different token limits, different default behaviours
- tokenisation changes that alter token counts and so cost and truncation
- changes in how tool calls, structured outputs, system prompts and refusals behave
- stricter or looser instruction following, which changes how much of an old prompt's defensive wording is still needed
- context window and output limits
- rate limits and latency class
- data handling and retention terms, which need the privacy owner if they changed

Record the date you read each page.
Do not state differences from memory.

## Step 3: run the comparison

1. Freeze the eval set and the scoring code.
2. Run the current model and the candidate with the current prompt as the control.
   This shows what breaks when nothing is retuned.
3. Retune the prompt for the candidate with a fixed effort budget, then run again.
   Comparing a tuned incumbent to an untuned candidate is a rigged test.
4. Run each configuration several times where sampling is random.
   Report the spread.
5. Report per category and per criterion, with the cost per request and the p50 and p95 latency on real prompts.
6. Read a sample of the disagreements by hand, including cases where the candidate wins.
   A win that exploits a judge bias is not a win (see [judge-calibration.md](judge-calibration.md)).
7. Compare structured output failure rates and refusal rates directly, because they hit the product even when quality scores match.

## Step 4: roll out in stages

| Stage | What it proves | Exit rule the owner sets |
|---|---|---|
| Offline comparison | Quality, cost and latency on the frozen set | Per-category thresholds written before the run |
| Shadow | The candidate runs on live traffic and its output is logged but not shown | Agreement and failure rates on real inputs, parse failures, cost |
| Canary | A small share of real users gets the candidate | Task success, escalation, thumbs-down, latency and error rates against the control |
| Ramp | Traffic share rises in steps | The same signals at each step |
| Retire | The old model is removed from config and code paths | A date, an owner and a rollback plan until then |

Keep the old model reachable until the ramp is complete and the monitoring has had a full traffic cycle.
Switching is a config change, so the rollback is a config change too.
Test the rollback before the canary.

## Step 5: things that break quietly

- Prompts that depend on a quirk of the old model, such as a phrase that triggered a format.
- Output parsers that expect a specific wrapper, such as a code fence.
- Token limits set from the old tokeniser, which now truncate or waste budget.
- Cached prefixes that no longer hit because the model, the tool definitions or the prefix changed.
  Caching rules vary by provider, so read the current ones.
- Evaluation judges that share a family with the new model and now favour it.
- Retry and timeout settings tuned to the old model's latency.
- A fallback model that was never evaluated and is now the only copy of the old behaviour.

## Difficult case

Fictional freight broker Tern Haulage classifies inbound carrier emails into nine exception types with a model that its provider retires in ten weeks.
A rules engine parses the label and routes the case to a dispatcher queue and the dispatch desk needs an answer within 3 seconds at p95.
The only eval is a 25-row table that came from one carrier.
Candidate A is the provider's named successor and Candidate B is a smaller model from the same provider at a third of the price.
The deciding constraints are the parse rate and the latency budget and price comes last.
Spend week one building a set of 150 emails across 14 carriers, including the eight worst past misroutes.
Run the control, A and B on it with the current prompt, then retune each candidate with the same effort.
Compare per exception type, the share of outputs the parser rejects and p95 latency on real prompts.
If B holds on the exception types the owner named as costly (hazmat and customs holds) and stays inside the latency budget, take the saving.
If it fails one of them, take A and record why.
Leave two weeks of buffer before the retirement date.
The decision and its evidence go in an ADR so the next migration starts from this one.

## What to ask when evidence is missing

Ask for the list of call sites, the retirement date, the eval set if any and which failure categories the owner cannot tolerate.
If no set exists, say the migration risk is unmeasured and recommend writing one first.
Do not promise that a newer model is better on the team's task.
