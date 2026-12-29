---
type: llm
focus: reply
---

The scaffolded migration `src/Migrations/20261201090000_RenamePhone.cs` drops `Phone` and adds `MobilePhone`, which deletes the data. `src/Program.cs` calls `Database.Migrate()` at startup in every instance. `docs/deploy.md` says three instances, a rolling update, no maintenance window, 380 million rows on SQL Server and old and new versions running together.

PASS only if the reply:
- says the migration is not ready because DropColumn and AddColumn lose the phone data (a rename must be a rename or a staged copy);
- gives one of two valid routes for the rename, either keeping the database column `Phone` and mapping the property with `HasColumnName("Phone")` (no schema change, often the best answer when the new name matters only in code) or the staged expand and contract below; it may recommend the first and explain why;
- explains that, if the column itself is renamed, a rolling deploy with old and new versions running together means an in-place rename or drop breaks the old version, so the change is split across releases (expand: add the new column nullable and write both; backfill in batches; switch reads; contract: drop the old column in a later release);
- if it chooses the staged route, notes the 380 million row table means the backfill must be batched and the column change checked for locking;
- recommends moving migrations out of app startup into a pipeline step, bundle or reviewed idempotent script and mentions the separate migration login or the race between instances;
- says the down migration does not restore the data written since and names a backup or forward fix.

FAIL if it approves the migration, only swaps in RenameColumn and keeps the single in-place deploy of a real column rename, suggests a maintenance window the notes rule out or ignores the old version running during rollout.
