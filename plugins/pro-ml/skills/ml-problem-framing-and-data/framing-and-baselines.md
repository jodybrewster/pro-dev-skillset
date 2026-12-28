# Framing and baselines

## Is ML needed at all

Ask these in order and stop at the first yes.

1. Can a rule a domain expert can state in one sentence make the decision well enough?
2. Does a lookup, a threshold or a sort on one existing column cover most of the value?
3. Is there too little labelled history to learn from or no way to get labels?
4. Is the decision made rarely enough that a person can do it?

A yes to any of these means ship the rule and revisit when the rule's errors are measured and costly.
A published industry guide makes the same point: do not be afraid to launch without ML and prefer ML over a complex heuristic only when the heuristic has grown unmanageable (see [sources.md](sources.md)).

## The decision the prediction drives

Write one sentence in this shape: "When the model says X, person or system Y does Z."
Then fill this table before any code.

| Item | Answer | Source |
| --- | --- | --- |
| Decision owner | | |
| Action per prediction | | |
| Capacity of the action (calls per week, review queue size) | | |
| Cost of a false positive | | person's figure or labelled estimate |
| Cost of a false negative | | person's figure or labelled estimate |
| Time from prediction to true label | | |
| Does the action change the outcome | | |

The last row matters.
When acting on a prediction changes the label (a retention offer stops churn), later training data is censored by the model's own use.
Plan a holdout group that receives no model-driven action or record that the loop is closed and say what it does to evaluation.

## Target definition

- Name the entity, the snapshot date and the horizon: "cancels within 30 days of the snapshot".
- Say what happens to entities that leave the data for another reason.
- Say what a missing label means (not yet known or negative).
- Keep the definition in code and in the framing note and make them match.

## Baselines

Build these before any learned model, on the same split and record each.

- A constant or majority-class predictor, to show what a score means with no skill.
- A rule baseline written with the domain owner.
- A simple model: logistic or linear regression or a shallow tree, with default settings.
- The incumbent: whatever the business uses today, even a spreadsheet.

A learned model is worth its upkeep when it beats the best of these by an amount the decision can use, at the action's capacity.
Say what "an amount the decision can use" is in the person's terms.
If no amount was given, mark it UNSET and ask.

## Choosing the first model

Start with the simplest model that can express the signal and get the pipeline from data to served prediction working end to end.
A published guide recommends getting the infrastructure right with a simple first model and testing the pipeline apart from the learning.
Add complexity only when error analysis points at it.

## Regression and forecasting notes

- For forecasts, the naive baseline repeats the last value or the same period last cycle.
- State the horizon and the refresh cadence.
- For a continuous target, name the loss in business terms (under-prediction and over-prediction rarely cost the same).

## Output of this step

- Decision sentence and table.
- Target definition.
- Baseline results with the split that produced them.
- A go or no-go for a learned model, with the reason.
