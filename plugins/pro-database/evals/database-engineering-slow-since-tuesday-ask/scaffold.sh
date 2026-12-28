set -e
cat > incident-notes.md <<'MD'
Slow since Tuesday morning. API p95 doubled. The database CPU graph went from about 30 percent to about 70 percent on Tuesday and has stayed there.
Nobody has captured any query text or plan. The monitoring tool shows only host-level metrics.
Tuesday also had: a deploy of the orders service, a pool size change on the reporting service and the monthly data import.
The database is PostgreSQL. The version is not recorded in this note.
MD
