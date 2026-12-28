# Reproducibility

A run is reproducible when someone else can rebuild the same model from the recorded inputs and get the same score within a stated tolerance.
Exact bit-for-bit equality is not always possible, for example with some GPU operations.
Say which tolerance you accept and why.

## What to pin

| Input | How |
| --- | --- |
| Code | Git commit hash on the run and a clean working tree |
| Data | A snapshot id, a content hash or a data-version-control pointer (`dvc.yaml` and its lock file), never "latest" |
| Config | One config file passed to the script, stored with the run |
| Environment | A lockfile, a container image digest or both |
| Randomness | Seeds for every source (below) |
| Hardware | Record device type when results depend on it |

## Seeds

- Pass `random_state` to scikit-learn estimators and splitters.
  The scikit-learn pitfalls page explains the difference between an integer and a `RandomState` instance and how repeated calls behave (see [sources.md](sources.md)).
- Seed NumPy, Python's `random` and the deep learning framework you use.
- For PyTorch, check the current reproducibility notes for deterministic algorithm flags and data loader worker seeds.
- Seed data shuffling and any sampling step.
- Log the seed on the run.

A single seed shows one draw.
To report a difference between two models, run several seeds or folds and report the spread.
Do not pick the best seed.

## Experiment tracking

MLflow Tracking is one option and others exist.
Whatever the tool, a run records:

- parameters and the config file,
- metrics at each evaluation point and at the end,
- the code commit and the data version as tags or parameters,
- the environment file,
- the model artifact and its signature,
- plots and the confusion matrix or a slice table as artifacts.

MLflow documents `autolog()` for common libraries and by default without extra configuration it writes to a local `mlruns` folder.
Check current documentation for the tracking server or database setup your team uses.
Autologging does not know your data version or business metric, so add those by hand.

```python
import mlflow

mlflow.set_experiment("late-invoice-model")
with mlflow.start_run():
    mlflow.log_params({"seed": 7, "split": "time", "data_version": DATA_VERSION})
    mlflow.set_tag("git_commit", GIT_COMMIT)
    # fit, evaluate
    mlflow.log_metric("precision_at_200", p_at_200)
```

## Naming and comparing runs

- One experiment per problem, one run per training execution.
- Tag runs with the split definition so runs on different splits are never compared.
- Compare candidates on the same split, same data version and same metric code.

## Reproduction check

1. Clone fresh and check out the recorded commit.
2. Restore the data version and the environment.
3. Run the recorded config.
4. Compare the headline metric with the original run.
5. Record the difference and whether it is inside tolerance.

If it is not, find the missing input before trusting the original number.

## Notebooks

- Restart the kernel and run all cells top to bottom before reporting a number.
- Move the training path into a script or module that a notebook calls.
- Strip outputs or keep them out of review diffs when your team prefers.
