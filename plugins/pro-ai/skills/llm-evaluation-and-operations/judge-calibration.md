# Judge calibration

A judge model is a measuring instrument.
Before its numbers decide anything, you need to know how often it is wrong and in which direction.
This file covers how to check a judge, how to correct for its errors and when to stop using it.

## Start by asking whether a judge is needed

Use the cheapest instrument that answers the question: a code check, a reference comparison, a judge, a human.
A judge fits properties that are real but cannot be written as code, such as "the reply answers the question asked" or "the tone is appropriate for a refund refusal".
It fits poorly where a deterministic rule exists, such as a cited id that must be in the retrieved set.
One judge per failure kind works better than one judge that scores overall quality, because each criterion can then be calibrated on its own.

## Build the labelled set the judge is checked against

1. Pick one failure kind and write its definition with two or three pass examples and two or three fail examples.
2. Collect outputs from production or from a pilot.
   Oversample the failures so the set has both classes in useful numbers.
   If the true failure rate is 3 percent, a random sample of 100 contains about three failures and says almost nothing about the judge's ability to catch them.
   Report the sampling scheme, because a set built by oversampling does not give the production failure rate.
3. Have people label each output pass or fail with a one-line reason.
   Use at least two labellers on a slice and measure how often they agree.
   Where they disagree, write the rule that settles it and fix the definition.
   A judge cannot agree with humans better than humans agree with each other.
4. Split the set into a development part used to write the judge prompt and a held-out part used once to report its quality.
   Prompt tuning against the whole set overstates agreement.

## What to measure

Compute a confusion matrix of judge verdict against the human label, treating the human label as the reference.

| | Human: fail | Human: pass |
|---|---|---|
| Judge: fail | caught failures (true positives for "fail") | false alarms |
| Judge: pass | missed failures | agreed passes |

Report these separately:

- Failure catch rate: caught failures divided by all human-labelled failures.
  This is the number that says whether the judge protects you.
- Pass agreement rate: agreed passes divided by all human-labelled passes.
  A low value means the judge flags good outputs and the team will stop trusting it.
- The counts behind each rate and an interval for each, because 25 failures give a wide interval.
  A Wilson or bootstrap interval is a reasonable choice; state which one.

Overall agreement is a poor summary when classes are unbalanced.
A judge that passes everything agrees with humans 97 percent of the time on a set with 3 percent failures and catches nothing.
Cohen's kappa corrects raw agreement for chance but is still a single number that hides direction, so read the confusion matrix first.

## Correcting a rate measured through an imperfect judge

When the judge is used to estimate how often failures occur in production, its errors bias the estimate.
If the judge's catch rate (sensitivity) and its pass agreement rate (specificity) are known from the labelled set, the observed flagged fraction can be corrected:

true failure rate is roughly (flagged fraction + specificity - 1) divided by (sensitivity + specificity - 1)

This is the Rogan-Gladen estimator.
It needs sensitivity plus specificity clearly above 1, otherwise the judge carries almost no information and the correction explodes.
The corrected value has its own uncertainty from the estimation of both rates, so report an interval and do not publish a single clean figure.
Check the assumption that the judge errs the same way on the production traffic as on the labelled set.
If production inputs differ from the labelled set, recalibrate on a fresh sample.

## Known biases to test for on purpose

Published work on model-based judging reports position bias in pairwise comparison, a preference for longer answers and a preference for answers written in the judge's own style (see [sources.md](sources.md)).
Do not assume your judge shows them or does not.
Test.

| Bias | Test | Remedy |
|---|---|---|
| Position | Swap the order of every pair and compare verdicts; the share of flips estimates the effect | Randomise order and run both orders, count a win only when it holds in both |
| Length | Take pairs where the longer answer is worse by human label; check the judge's win rate for the longer one | Add a length-controlled comparison and a rubric line that penalises unsupported claims |
| Self-preference | Compare verdicts on outputs from the judge's own model family with outputs from others, with human labels as reference | Use a judge from a different family than the system being judged |
| Format and tone | Rewrite a good answer in a confident bulleted style and a bad answer in a plain style; see if verdicts follow style | Strip formatting before judging or state it is irrelevant in the rubric |
| Leniency or strictness drift | Track the judge's pass rate on a fixed anchor set over time | Re-calibrate when the anchor pass rate moves |

## Improving a judge

Change one thing, then re-measure on the development set and once on the held-out set.

- Tighten the definition and add an example of the specific miss.
- Ask for the reason before the verdict so the model reads the evidence first and parse the verdict in code.
- Split a compound rubric into single-criterion judges.
- Show the judge the source material the answer should be grounded in, so it checks claims instead of tone.
- Prefer a binary pass or fail with a reason to a 1 to 10 scale.
  If a scale is used, fix the threshold that turns it into pass or fail before measuring agreement.
- Few-shot examples help and also leak: do not reuse them in the held-out set.

Stop when the failure catch rate and pass agreement rate meet the thresholds the owner wrote down before the run.
Leave them UNSET in a draft.
If no prompt change reaches them, the criterion may be too vague for any judge, so put a human on it or replace it with a code check.

## Keeping a judge honest after launch

- Re-run the held-out set whenever the judge model, the judge prompt, the rubric or the style of the system's answers changes.
- Keep a rolling human review of a sample of judged outputs.
  Compare the human and judge verdicts on it and chart the catch rate.
- Version the judge prompt and store its version beside every score.
- Never compare scores produced by different judge versions without a bridging run on the same outputs.
- Treat a sudden score jump as a judge or data change until shown otherwise.

## Difficult case

Fictional contract-review vendor Corvane Legal scored a new summary prompt 0.9 points higher on a 5 point completeness rubric.
Its lawyers read a sample and liked the new summaries less.
The confusion matrix on 36 labelled summaries, 14 of them failures, showed a catch rate of 5 of 14 and a pass agreement rate of 21 of 22. The judge missed most failures and almost never flagged a good summary.
The new prompt put every summary in bold-headed bullet sections that looked thorough but dropped two clauses in several of them.
The format test restyled ten complete summaries as bold-headed bullets and ten incomplete ones as plain prose.
The judge's scores followed the style and not the content in 14 of those 20 summaries.
The judge prompt was rewritten to list the clauses that must appear and check each against the source contract, with formatting declared irrelevant.
The catch rate was recomputed on a held-out set before the judge was used again and the 0.9 point gain was withdrawn until that was done.

## What to ask when evidence is missing

If someone asks "is the judge good enough" with no human labels, say the question cannot be answered.
Ask for human-labelled outputs for one criterion with failures included and the labelling rule.
Suggest about 30 as a working starting point and justify the number from the expected failure rate and the interval width the owner can accept, because it is not a fixed rule.
Offer to draft the labelling guide and the confusion-matrix script.
Until then, report judge scores as unvalidated.
