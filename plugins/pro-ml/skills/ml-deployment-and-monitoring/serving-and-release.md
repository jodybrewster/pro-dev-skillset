# Serving and release

## Batch or online

| Question | Leans batch | Leans online |
| --- | --- | --- |
| How fresh must the prediction be | Hours or a day is fine | Needed at the moment of the request |
| Are inputs known ahead | Yes, a table of entities | No, they arrive with the request |
| How many entities | Many, scored together | One at a time |
| Failure effect | A late table | A failed user request |
| Operational load | A scheduled job | A service with latency and availability duties |

Batch is simpler to test, roll back and cost.
Online adds a service with timeouts, scaling and a fallback.
A hybrid (batch for most, online for the long tail or a refresh) is common.
For online serving always define a fallback when the model is unavailable: the rules baseline from framing is a natural one.

Latency and availability targets come from the product owner.
Mark them UNSET until given.

## Serving features

- Serve the features with the same code or the same definitions used in training.
- A published guide recommends logging the features used at serving time and training on those logs where possible (see [sources.md](sources.md)).
- Pin the feature code version to the model version.
- Online lookups need the freshest value that was valid at request time and no later one.

### Feature store trade-offs

A feature store offers shared definitions, point-in-time correct joins and one place for offline and online values.
It costs a platform to run, a learning curve and a migration.
For one or two models a shared package with a parity test is often enough.
Consider a store when many models share features, point-in-time joins keep going wrong or online and offline values keep diverging.
Check current documentation of the product you are considering.

## Registry and promotion

A model registry holds versions with their metadata so that promotion is a recorded act.
MLflow documents a model registry with versions, aliases such as `@champion` and tags for controlled promotion (see [sources.md](sources.md)).
Check whether stage-based promotion or aliases are the current recommendation in your MLflow version.

Each registered version records:

- code commit and data version,
- run id with metrics, threshold and slice results,
- model card link,
- input and output schema,
- approver and date.

Promotion rules to write down: who approves, which checks must pass (metric beats the incumbent with the spread, slice floor, parity test, schema match) and how a version becomes `champion`.
Serving reads the alias, so a rollback is a repoint.

## Release steps

1. Shadow: the new model scores live inputs and its output is stored and compared but never shown.
   Pass condition examples: no crashes, score distribution within a written range of the incumbent, latency inside the product target.
2. Canary: a small share of traffic or entities uses the new model.
   Pass condition: no regression on the guard metrics for a stated period, with a stated minimum number of labelled outcomes where labels are quick.
3. Ramp: raise the share in steps with a hold at each.
4. Full: the old version stays deployable for a stated period.

Write the pass conditions before the release starts, with numbers the owner chose.
Do not borrow numbers from another system.
When labels are slow, canary on input and score behaviour and say the outcome gate comes later.

## Rollback

- Keep the previous model and its feature code deployable.
- Rollback is one documented action: repoint the alias or redeploy the prior image.
- Batch outputs from the bad version may need regeneration or invalidation.
- Record who may trigger a rollback without asking.
- Test the rollback before the first release and after any change to the path.

## Inference cost

Estimate from real volumes: requests or rows per period, compute per prediction measured on a sample, storage for logs and the cost of the feature pipeline.
Label the result an estimate and show the assumptions.
Check current pricing documentation for any paid service rather than quoting remembered prices.

## Runbook contents

- What the model does and the decision it drives.
- Owner and on-call contact.
- Dashboards and alerts, with the action for each.
- Rollback steps.
- How to disable the model and what the fallback does.
- Retraining procedure and who approves.
- Known failure modes from the model card.
