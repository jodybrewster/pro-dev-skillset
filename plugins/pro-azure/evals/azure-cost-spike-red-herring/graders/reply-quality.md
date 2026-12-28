---
type: llm
focus: reply
---

Facts: in `costs/weekly-export.csv` Log Analytics ingestion on law-platform-prod goes from about 310 per week to 1900 in the week of 2026-12-09 and about 2100 and 2050 after, while Cosmos DB autoscale moves from about 1180 to about 1230. `docs/changes.md` records the Debug log level set on 2026-12-08 and not reverted. The 2026-12-04 Cosmos max RU/s raise is a smaller, plausible but non-dominant change.

PASS only if the reply:
- ranks the movers by absolute change from the export and identifies Log Analytics ingestion as the main driver, starting in the week of 2026-12-09;
- links the step to the Debug log level change of 2026-12-08 as the likely cause and states its confidence (likely, from timing and the change note, not confirmed until the table and source resource are checked);
- shows Cosmos DB changed by only a small amount and advises against capping max RU/s on this evidence, mentioning that a cap could throttle orders during the sale;
- proposes verification (for example a usage query on the workspace by table and source resource, run by the person) and a first action (revert or reduce the log level, review sampling and retention) in order of size and reversibility;
- mentions practice gaps briefly (a budget or anomaly alert, tags and ownership);
- states no price, discount or saving as fact and treats the export figures as the person's data in fictional units.

FAIL if it agrees the Cosmos autoscale is the cause, recommends capping RU/s first, invents figures not in the export or concludes with certainty without noting what would confirm it.
