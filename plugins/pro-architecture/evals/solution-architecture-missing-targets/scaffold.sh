set -e
mkdir -p docs
cat > docs/architecture.md <<'MD'
# Claims platform (fictional, Lantern Mutual)
Components: claims-web, claims-api, a Postgres database in one region, an object store for photos, a nightly batch that exports to the finance system.
Backups: `pg_dump` at 02:00 to a bucket in the same region. Retention 14 days.
Restore: never rehearsed. No runbook.
Photos: replicated to a second region by the storage provider default.
MD
cat > docs/operations.md <<'MD'
On call: one engineer per week, no secondary. No dashboard of claim submission counts.
Business owner for the platform: not recorded.
MD
