# Data quality, labels, features and privacy

## Data quality checks

Run these on the training table before modelling and keep the script.
Report counts the script printed, never remembered ones.

- Row count by period, to catch gaps and double loads.
- Key uniqueness: one row per entity per snapshot.
- Missingness by column and by period and whether missing means "not applicable" or "lost".
- Ranges, units and impossible values (negative ages, dates in the future).
- Duplicates, exact and near.
- Category drift: new, renamed or merged values over time.
- Distribution of each main feature by period, to see shifts the model will meet in production.
- Join fan-out: row count before and after each join.

Turn the stable checks into assertions that run in the pipeline, so a bad load stops the run.
A published guide advises detecting problems before exporting a model and watching for silent failures such as a stale table (see [sources.md](sources.md)).

## Label quality

- Who or what produces the label and how often is it wrong?
- Is the label a proxy (a click for interest, a refund for dissatisfaction)?
- Do annotators agree?
  Measure agreement on a sample and record it when labels are human.
- Is the label missing not at random (only reviewed cases have labels)?
- Is the label affected by past model decisions?
- Is a label corrected after the fact and which version was used to train?

Fix label problems before tuning.
No tuning recovers a target that does not mean what the business thinks it means.

## Class imbalance

1. Keep the real class rate in the test set.
2. Pick metrics that respect the rate: precision and recall at the working threshold and PR-AUC (see `ml-experiments-and-validation`).
3. Try class weights or a tuned decision threshold before resampling.
   scikit-learn documents threshold tuning with `TunedThresholdClassifierCV` in recent versions.
   Check the documentation for your version.
4. If you resample, do it inside the training fold only.
5. If probabilities feed a downstream calculation, check calibration after any reweighting, because weights shift the scores.

## Features shared between training and serving

Training-serving skew comes from different code paths, different data at the two times or a feedback loop.
Practices that reduce it, drawn from the published guide:

- Reuse the same feature code in training and serving.
- Log the features used at serving time and train on those logs where you can.
- Beware joins to tables that change between training and serving time.
- Measure skew: compare the training distribution with serving logs for each feature.
- Give each feature column an owner and a short description.

A feature store is one way to share definitions.
Its trade-offs are in `ml-deployment-and-monitoring`.
It is not required for a small system.
A shared Python package with a parity test is often enough.

## Parity test

Take a sample of raw records, run the training feature code and the serving feature code on them and assert the outputs match within a stated tolerance.
Run it in CI whenever either path changes.

## Privacy and consent for training data

- List the personal data fields in the training table and the purpose each serves.
- Check whether the purpose matches what the data was collected for and what people were told.
- Drop or coarsen fields the model does not need.
- Decide retention for the training snapshot and the logged features.
- Check whether sensitive attributes are used directly or by proxy (postcode, name, device).
- A model can memorise rows, so a trained artifact may need the same access controls as the data.

Whether a use is lawful is a legal question.
Do not give a compliance conclusion.
Write the question down and hand it to `software-counsel` (pro-legal) with the field list and the purpose.

## Output

A data-quality summary with script output, a label note, the imbalance plan, the feature ownership list, the parity test and the privacy question list.
