# Leakage and splits

Leakage is information at training time that will not exist at prediction time.
It makes offline results optimistic and production results poor.
The scikit-learn documentation defines it the same way and says never to call `fit` on test data (see [sources.md](sources.md)).

## Choose the split from the deployment

| How the model is used | Split | Why |
| --- | --- | --- |
| Predicts the future from the past | Time-based: train earlier, test later | A random split trains on the future |
| Many rows per customer, device or patient, scored on returning entities | Time-based within entity or random with a clear note | Grouping would remove the repetition seen in production |
| Many rows per entity, scored on new entities | Group split by entity | The model must not memorise the entity |
| Independent rows, no time order | Stratified random | Keeps class proportions |
| Hyperparameter search | Nested or time-ordered inner folds | Tuning on the test set leaks |

For cross-validation on ordered data scikit-learn offers `TimeSeriesSplit`, where each training set is a superset of the one before.
For grouped data it offers `GroupKFold`.
Check the current signature and gap options in the documentation for your version.

## Label delay

If the true label arrives `d` days after the event, a training row at time `t` is only valid when `t + d` is before the test period starts.
Cut training at the test start minus the delay.
A row whose label was filled in later by a different process may also carry information the live system never had.

## Leakage review

Answer each item with a file and line or "not applicable" with a reason.

1. Target leakage: is any feature computed from the outcome, a downstream event or a field filled in after the outcome (a cancellation reason, a refund flag, a case-closed date)?
2. Time leakage: does every feature use only data timestamped before the snapshot?
3. Preprocessing leakage: are scalers, imputers, encoders, PCA and feature selection fitted inside the training fold?
4. Aggregate leakage: are group means, target encodings and rolling statistics computed without the row's own label and without future rows?
5. Duplicate leakage: do near-duplicate rows, repeated entities or the same document sit on both sides of the split?
6. Resampling leakage: is oversampling or SMOTE applied after the split and inside each training fold only?
7. Selection leakage: were features, models or thresholds chosen by looking at the test score?
8. Join leakage: does a join to a "current state" table pull values that changed after the snapshot?
9. ID leakage: do row ids, file names or insertion order encode the label?
10. Evaluation reuse: has the final test set been scored more than once while deciding things?

## Safe preprocessing pattern

Put every learned transform and the model in one pipeline object and cross-validate the pipeline.
Then each fold fits the transforms on its own training part.

```python
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import TimeSeriesSplit, cross_val_score

model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
scores = cross_val_score(model, X_sorted_by_time, y, cv=TimeSeriesSplit(n_splits=5), scoring="average_precision")
```

The data must be sorted by time before `TimeSeriesSplit` is used.

## Smells that suggest leakage

- A single feature carries most of the importance and it is a status or date field.
- Offline performance is far above the baseline and above anything the domain owner thinks is plausible.
- Performance drops sharply the first time the model sees data from after the training period.
- Removing one column changes results a great deal.

None of these proves leakage.
Each is a reason to run the review above.

## Reporting

State the split, the cut dates, the label delay and the review answers in the framing note.
Do not report a number from a split that failed the review.
