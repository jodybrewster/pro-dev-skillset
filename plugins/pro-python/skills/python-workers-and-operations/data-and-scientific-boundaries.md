# Data and scientific stack boundaries

Detail for [SKILL.md](SKILL.md).
Scope: where service code meets NumPy, pandas, Polars, notebooks and model code.
Deep modelling, statistics and model evaluation are outside this plugin.
Library behaviour changes quickly: check the documentation for the installed versions (see [sources.md](sources.md)).

## Where trouble starts

Service code and analysis code have different habits.
Notebooks mutate global state, load whole files and trust column names.
Services need bounded memory, stable schemas and predictable latency.
Most incidents sit at the seam between them.

| Seam | Typical failure | Check |
| --- | --- | --- |
| Notebook to module | Hidden state and execution order; results differ from the notebook | Run the module from a clean process and compare outputs on a fixed sample |
| DataFrame in a request path | Memory spike and latency grows with data size | Peak memory and time on production-sized data, not a sample |
| Frame as an API type | Column names and dtypes become an unstated contract | Validate a schema at the boundary (a schema library or a model per row) |
| Row-wise Python loops over a frame | Orders of magnitude slower than vectorised or native code | Profile; replace `apply` and `iterrows` on large inputs |
| Chained assignment and views versus copies | Silent wrong data or warnings | Use the library's recommended copy semantics for the installed version |
| Dtype surprises | Integers become floats with missing values; timestamps lose timezone | Assert dtypes after load and before write |
| Float money | Rounding errors in totals | Integer minor units or `Decimal`; never float for currency |
| Timezones | Naive versus aware datetimes compared or joined | Store UTC, convert at the edge, assert awareness |
| Random seeds | Irreproducible runs | Seed explicitly and record it with the output |
| Model loading in a worker | Each process loads a multi-gigabyte model; memory multiplies by worker count | Load once and share, or reduce worker count; measure resident memory per worker |

## Choosing the tool at the boundary

| Situation | Lean toward | Reason |
| --- | --- | --- |
| Small in-memory tables, interactive analysis | pandas | Ecosystem and familiarity |
| Large columnar data, need speed and lazy plans | A columnar engine (Polars, DuckDB) | Streaming and query planning |
| Numeric arrays | NumPy | Native loops; keep the hot path out of Python |
| Data larger than memory per node | Partitioned processing or a query engine on files | A single frame will not fit |
| A service that returns small aggregates | Push the aggregation to the database | Moving rows to Python to sum them is the slow path |

Do not choose by benchmark headlines.
Ask for the data size, the operation and the target latency, then measure on a sample of that shape.

## Productionising analysis code

1. Extract pure functions with typed inputs and outputs and a fixture with a small known answer.
2. Pin the numeric stack versions in the lock file.
   Behaviour of defaults changes between releases and between BLAS builds, so results can shift in the last digits.
   Tests compare with a tolerance, never `==` on floats.
3. Put schema validation at load and write.
4. Bound memory: read in chunks or by partition, set a maximum input size, fail loudly above it.
5. Record input identity, code version, seed and library versions with each output so a number can be reproduced.
6. Keep notebooks as exploration.
   Pipeline code runs from the module, not from a notebook.

## Diagnosing a memory or time blow-up

1. Reproduce with production-shaped data.
2. Memory: `tracemalloc` does not see native allocations, so use a native-aware memory profiler or compare process resident size to the frame's reported memory use.
3. Look for copies: chained operations that each allocate, a merge that explodes rows (a join on a non-unique key), `concat` in a loop.
4. Time: sample with a profiler and confirm whether the time sits in Python-level loops or native code.
5. A join that multiplies rows is a correctness bug first and a performance bug second; check row counts before and after each join.

Red herring: "the machine needs more RAM".
A many-to-many join or a Python loop builds the problem faster than hardware can absorb it.

## What to ask when evidence is missing

- How large is the real input and how fast does it grow?
- Does the result need to be reproducible and how is that checked?
- Who owns the schema of the data this code consumes?
- Where does this run (request path, batch job, notebook)?

## When to hand off

- Statistical validity, feature engineering and model evaluation need a data scientist.
- Warehouse modelling and query tuning belong to `pro-database`.
- Pipeline orchestration and scheduling are `/pro-platform:delivery` territory when it is about infrastructure and `python-workers-and-operations` when it is task code.

## Failure modes

- A DataFrame passed through five layers with no schema.
- `apply(axis=1)` on millions of rows.
- Float equality in tests.
- A model loaded per request.
- Reporting a speed-up measured on ten thousand rows as if it held at a hundred million.
