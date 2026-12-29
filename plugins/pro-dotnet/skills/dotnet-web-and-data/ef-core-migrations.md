# EF Core migrations in production

Depth for [SKILL.md](SKILL.md).
Query speed belongs to the bridged `optimizing-ef-core-queries`.
This note covers schema change safety, which that skill does not.

## How a migration reaches production

| Method | Fits | Risk |
| --- | --- | --- |
| `Database.Migrate()` at startup | a single instance, local or test | several instances racing; the app needs schema-change permission; a failed migration leaves the app crash-looping |
| `dotnet ef database update` in a pipeline step | simple deploys with one job | the pipeline needs a connection and a build of the project |
| Migration bundle (`dotnet ef migrations bundle`) | a self-contained executable the pipeline runs | build per environment; test the bundle |
| Idempotent SQL script (`dotnet ef migrations script --idempotent`) | a DBA review gate or a locked-down database | EF's migration lock does not apply to scripts you run outside EF |

From EF Core 9 the tooling and `Migrate` take a database lock so two runners do not apply migrations at once and `Migrate` throws when the model has pending changes against the last migration.
Add `dotnet ef migrations has-pending-model-changes` to CI so a forgotten migration fails the build, not the deploy.
Check the applying-migrations page for your EF version.

## The scaffolded migration is a draft

Read every migration before it merges.

- A rename is often scaffolded as drop and add, which deletes the data.
  First ask whether the database needs the new name at all: keeping the column and mapping the property with `HasColumnName` changes no schema and is often the best answer.
  When the column must change, `RenameColumn` or `RenameTable` keeps the data but breaks a version that still reads the old name, so under a rolling deploy use expand and contract below.
- `AlterColumn` to NOT NULL on a populated table fails or needs a default; add the column nullable, backfill, then alter.
- Dropping a column or table is irreversible once applied.
  Delay it until no running version reads it.
- Large table changes (new index, type change) can lock the table; use the provider's online option and run in a quiet window.
- Data changes through `migrationBuilder.Sql` must be idempotent and set-based.
  Do not call application code or `DbContext` in a migration; the model may differ from what the migration saw.
- Migrations are ordered by id; two branches that both add one need the later one regenerated or merged by hand.
  Keep the model snapshot in source control and resolve its conflicts deliberately.

## Zero-downtime changes: expand and contract

Old and new application versions run together during a rollout, so the schema must satisfy both.

1. Expand: add the new column or table, nullable or defaulted.
   The old version ignores it.
2. Dual write or backfill: the new version writes both; a job fills history in batches.
3. Switch reads to the new column.
4. Contract: remove the old column in a later release, after no old version runs.

Each step is its own migration and its own deploy.
A change that cannot be split this way needs a planned maintenance window; say so rather than hide it.

## Rollback

- A down migration undoes the schema, not the data written since.
  Treat it as a tool for development and plan production rollback as a forward fix or a restore.
- Take or confirm a backup point before a destructive migration and name who can restore.
- A script that has applied half and failed: SQL Server wraps most steps in a transaction, other providers differ, so read the provider notes before assuming atomicity.

## Seeding

- Use `HasData` only for small static reference data; it becomes part of migrations.
- Environment or tenant seed data belongs in a separate, idempotent seeding step.

## Checks

1. Generate the idempotent script and read it against the target database version.
2. Run the migration on a copy of production-sized data and note the time and locks.
3. Run old application code against the migrated schema and confirm it works.
4. Confirm the app's runtime login cannot alter the schema when a separate migration login exists.
5. `has-pending-model-changes` passes in CI.

## When to ask first

Ask for the provider and version, the table sizes, whether several versions run during deploy and who owns the backup before advising on a destructive change.
