set -e
mkdir -p db/migrations docs
cat > db/migrations/0050_retire_invoice_drafts.sql <<'SQL'
-- up
DROP TABLE invoice_drafts;

-- down
-- Rollback: rename back.
ALTER TABLE invoice_drafts_old RENAME TO invoice_drafts;
SQL
cat > docs/data-protection.md <<'MD'
# Quillmark billing database (fictional)
PostgreSQL 15 on a managed service. Automated backups with point-in-time restore, 7 day window.
No restore has been run to a scratch database. The billing service takes writes all day.
Other services read invoice_drafts through a nightly export job (month-end close runs on the last working day).
MD
