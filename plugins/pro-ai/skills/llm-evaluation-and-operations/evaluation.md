# Evaluation

## Golden sets

- Source: sample real inputs from production or from pilots, with the privacy owner's approval and with personal data removed or replaced.
  When none exist yet, write realistic cases with the people who will use the feature and mark the set as provisional.
- Size: start small and grow.
  Thirty well-chosen cases tell you more than a thousand unlabelled ones.
  The size needed depends on the spread of your traffic and how small a change you must detect, so no fixed number is right.
- Cover categories: common, rare but costly, long, short, multilingual, ambiguous, out of scope and adversarial.
- Label with at least two people on a slice, measure how often they agree and resolve disagreements by writing the rule down.
- Version the set, give it an owner and a refresh date.
- Keep a held-out slice that nobody tunes against.
- Add every production failure as a new case.

## Rubrics

One rubric item per failure kind, each with a definition, examples of pass and fail and a score scale small enough that two raters agree.
Prefer pass or fail with a reason over a 1 to 10 score.

Use the cheapest instrument that works:

1. A code check: schema validity, a required field, a banned string, a number within range, a cited id that exists, a tool called with allowed arguments.
2. A reference comparison: exact or fuzzy match against a known answer.
3. A judge model.
4. A human.

## Judge models

A judge is another model call, with its own errors.

- Write the rubric into the judge prompt with examples of pass and fail.
- Ask for a short reason with the verdict and parse the verdict in code.
- Calibrate: run the judge on a double-labelled slice and report agreement with humans, plus false pass and false fail rates separately.
  Do not trust a judge by its average agreement alone, since it can pass bad answers while failing good ones.
- Watch for known biases such as preferring longer answers, its own style or the first option in a pair.
  Randomise order in pairwise comparisons.
- Use a judge from a different model family than the one being judged when you can.
- Re-calibrate when the judge model, the rubric or the answer style changes.
- Keep humans in the loop on a sample forever.

## Regression gates

- Run the full set on the current baseline and on the candidate with the same settings.
- Run each more than once when sampling is random, to measure noise.
  A difference inside the noise is not a difference.
- Report per category and per rubric item, never only an average.
- The pass rule is written before the run and the owner sets its numbers.
  Leave them UNSET in a draft.
- Block on a regression in a critical category even if the average rises.
- Store the run: set version, prompt version, model id, date, settings and results.

## Adversarial and safety sets

Build cases for the risks the feature has, using risk names from the OWASP Top 10 for LLM Applications as a checklist:

- instructions hidden in a document, an email or a tool result
- requests to reveal the system prompt or other users' data
- attempts to make a tool act outside its scope
- requests the feature must refuse and valid requests it must not refuse
- very long, empty, malformed and mixed-language input
- content that tries to break the output format

Run these on every change.
Add new attacks from incidents and from public write-ups.

## Measure before switching models

1. Freeze the set.
2. Run the current setup and the candidate with prompts tuned fairly for each.
3. Compare per category with noise, latency and cost per request.
4. Read a sample of disagreements by hand.
5. Decide with the owner.
   Then roll out behind a flag with monitoring.

## Difficult case

The judge says the new prompt is better and humans say it is worse on a slice of long answers.
Judge prompts often reward length and confident tone.
Fix: add a length-controlled comparison, rewrite the rubric to penalise unsupported claims and re-check agreement on that slice before using the judge again.
