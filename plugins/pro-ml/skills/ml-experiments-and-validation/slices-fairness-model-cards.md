# Slices, fairness and model cards

## Error analysis by slice

An overall number hides where the model fails.

1. Pick slices from the product, not from the model: customer segment, region, device, plan, age of account, data source, time period, rare categories, missing-value patterns.
2. For each slice report size, positive rate, the headline metric and an interval.
3. Mark slices too small to judge instead of dropping them.
4. Read at least a few dozen misclassified rows by hand, including confident errors.
5. Group the errors by cause: label error, missing feature, leakage you did not see, a real hard case.
6. Turn each cause into an action: fix labels, add a feature, add a rule, accept and document.

Read the rows before adding model complexity.
A published guide advises looking for patterns in measured errors and creating features from them (see [sources.md](sources.md)).

## Slice table

| Slice | Rows | Positive rate | Headline metric | Interval | Verdict |
| --- | --- | --- | --- | --- | --- |

Fill it from a run.
Leave a cell empty rather than guess.

## Fairness checks across groups

Fairness depends on the harm and the setting and no single metric covers it.
Do the checks below and report the results without drawing a legal conclusion.

1. Name the groups the model could affect and the decision it drives (credit, hiring, pricing, access, care).
2. Report the headline metric, the positive prediction rate, the false positive rate and the false negative rate by group, with intervals.
3. Compare groups and state the gaps as measured.
4. Check whether a group attribute is used directly or by proxy.
5. Check whether labels differ in quality by group.
6. Try removing a suspect feature and report the effect on both accuracy and the gaps.
7. Record which fairness definitions were considered and which one the owner chose, because common definitions cannot all hold at once.

When the model touches regulated decisions or protected characteristics, involve legal early.
Name `software-counsel` (pro-legal) and give it the group list, the decision, the gaps measured and the data purpose.
Do not state that a model is compliant, lawful or unbiased.
Say what was measured, on which groups and what remains open.

## Model card

A model card is a short document that travels with the model.
The original proposal describes reporting benchmarked evaluation across conditions and groups and stating the intended context of use (see [sources.md](sources.md)).
Use these sections.

- Model details: name, version, owner, date, type, training code commit, data version.
- Intended use: the decision, the users and out-of-scope uses.
- Training data: source, period, size from the run, known gaps, personal data handling.
- Evaluation data: split, period.
- Metrics: headline metric at the threshold with its interval, baselines, calibration.
- Slice and group results: the table above.
- Limits and known failures: where it is weak, what inputs break it.
- Ethical and legal notes: open questions and who owns them.
- Monitoring and retraining plan: link to the deployment notes.
- Change log: what changed since the previous version.

Update the card at each promotion.
A card with placeholders for numbers is a template, not a card.
Fill every figure from a run id or leave it marked unmeasured.

## Review gate

Before promotion confirm:

- slice table exists and the weakest slice is understood,
- group results exist for affected groups,
- legal questions are written down and routed,
- the card is current.
