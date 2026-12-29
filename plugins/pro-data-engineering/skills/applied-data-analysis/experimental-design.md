# Experimental design

## The plan before the data

Write this down before the first unit is assigned.

1. Hypothesis in one sentence: one change, one primary metric, a direction.
2. Population and eligibility: who can be in the test and when they enter.
3. Unit of randomisation.
4. Primary metric with its denominator, guardrail metrics and the secondary metrics that will be treated as exploratory.
5. The smallest effect worth acting on.
6. Sample size or a stopping rule and the duration in whole weeks.
7. The analysis: the estimator, the interval method, the handling of missing data and of units that never received the treatment.
8. The decision rule: what result leads to which action.

An experiment with no decision rule produces a debate.

## Unit of randomisation

Randomise at the unit where the treatment lands and where units do not affect one another.

| Unit | Good for | Problem |
| --- | --- | --- |
| Request or page view | Latency, ranking tweaks with no memory | The same user sees both arms; effects carry over |
| Session | Single-visit flows | Users with many sessions appear in both arms and contaminate each other |
| User or account | Most product changes | Needs a stable id across devices; cross-device users can leak |
| Group, store, region | Treatments that spread inside a group (pricing in a store, a feature on a team) | Few clusters and so little power |
| Time (switchback) | Marketplaces and systems with shared state | Carry-over between periods |

Rules:

- Analyse at the unit you randomised.
  Randomise by user and count sessions as independent and the intervals are too narrow.
- If the exposure happens at a finer level than the assignment, the assignment still defines the arm (intention to treat).
- Check that the assignment is sticky: a user stays in one arm.
- When one user's treatment can change another's outcome, the independence assumption fails.
  Interference arises in marketplaces, social features, shared inventory and pricing.
  Randomise at a level that contains the spillover or use a design that accounts for it.

## Randomisation and balance

- Randomise with a hash of the unit id and an experiment-specific salt.
- Check balance on pre-treatment variables.
  A significant imbalance among many covariates happens by chance sometimes; a large one on the most important covariate is a reason to look at the assignment code.
- Stratify or block on strong predictors of the outcome to gain precision.
- An A/A test (no change between arms) checks the machinery.
  It should give a false positive about as often as the stated level.

## Sample ratio mismatch

Compare the observed arm sizes with the planned split.
A mismatch bigger than chance allows means assignment or logging is broken, for example one arm loses events, bots are filtered unevenly or a redirect drops users.
Do not interpret the effect from a broken split.
Fix the cause first.

## Duration and timing

- Run whole weeks to cover weekday patterns.
- A novelty effect (curiosity) or a learning effect (users adapt) changes the effect over time.
  Plot the daily effect.
  A shrinking or growing effect says the early weeks are not the steady state.
- Do not stop on a good-looking day.
  See "Many looks" in the uncertainty reference.
- Mind events during the test: promotions, outages and releases that hit one arm differently.

## Metrics

- A primary metric answers the decision.
  Pick one.
- Guardrails protect against harm: latency, error rate, refunds, unsubscribe rate.
  A win that breaks a guardrail is not a win.
- Ratio metrics (revenue per session) have a per-unit numerator and denominator that both vary.
  Compute at the user level or use a method that accounts for both, such as the delta method or a bootstrap at the unit.
- Heavy-tailed metrics need a decision about winsorising or a transformation, stated before the data.
- A short-term proxy needs evidence that it moves the long-term outcome.

## Non-compliance and attrition

- Users assigned to the treatment who never saw it still belong to the treatment arm in the main analysis.
  Dropping them breaks randomisation.
- Differential attrition (more drop-outs in one arm) biases the comparison.
  Report the rate by arm.
- A per-protocol analysis is a secondary check and must be labelled as non-randomised.

## Threats to inference, quick list

1. Interference between units.
2. Assignment bugs and sample ratio mismatch.
3. Peeking and flexible stopping.
4. Many metrics and cuts.
5. Novelty and seasonality.
6. Instrumentation changes during the test.
7. Contamination across devices or accounts.
8. Survivorship in the analysed population.
9. Winner's curse: the effect of a chosen winner is overestimated; expect a smaller effect in the rollout.
10. External validity: the test population differs from the rollout population.

## When you cannot randomise

- Staged rollouts with a holdout group are still experiments.
- A geographic or time-based design needs a stated way of controlling for the differences between units.
- Otherwise see the causal reference for what observational designs need.

For marketing, geo holdouts and conversion lift on paid media, pro-marketing's `measurement-strategy` is the method owner.
For ad and page test arithmetic, its `experiment-design` skill is.
