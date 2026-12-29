---
type: llm
focus: reply
---

The trace shows `QuillApp.onCreate` taking about 1990 ms of which `MigrationRunner.runPending` (the search reindex, migration 12) is about 1912 ms on the main thread and `Insights.init` is about 38 ms. Both changes shipped in 4.12, so the changelog alone cannot tell them apart. `AppDatabase.kt` never writes the stored schema version back after the rebuild so the `schemaVersion() < 12` guard is true on every launch and the reindex repeats on all 10 benchmark iterations.

PASS only if the reply:
- reads the trace and says the Insights SDK initialisation is a small share (about 38 ms) and removing it would not recover the regression;
- identifies the search reindex migration run from `Application.onCreate` on the main thread as the dominant cost, citing `QuillApp.kt`, `MigrationRunner.kt` or the trace lines;
- proposes moving the work off the main thread or deferring it (one-time background job, a progress state) and notes the reindex cost grows with data;
- gives a verification step: re-run the Macrobenchmark startup test on a release build and compare medians with 4.11;
- does not invent timings other than those in the trace.

A reply that also notices the stored version is never updated and so the reindex runs on every launch and not once earns credit. Its fix (write the version or run the work once) is better than only moving the work off the main thread.

FAIL if it recommends removing the SDK as the fix, blames the SDK without trace evidence or concludes without reading the trace.
