set -e
mkdir -p incident
cat > incident/timeline.md <<'MD'
# checkout outage notes (fictional)

- Date of the incident: Tuesday 2026-12-29.

- 14:00 deploy of checkout-web from commit 9f31c2e started, finished 14:03.
- 14:05 first alert: error ratio on checkout confirmation above threshold.
- 14:07 on-call checked the dashboard: errors are at 100 percent for calls from checkout-web to payments-api.
- 14:12 someone proposed rollback of the 14:00 deploy.
- Traffic is normal for a Tuesday afternoon.
MD
cat > incident/deploy.json <<'JSON'
{
  "service": "checkout-web",
  "commit": "9f31c2e",
  "changed_files": ["docs/runbook.md", "README.md"],
  "image_digest_before": "sha256:4be0a1",
  "image_digest_after": "sha256:4be0a1",
  "note": "docs-only change, image rebuilt from cache, same digest"
}
JSON
cat > incident/logs.txt <<'LOG'
14:05:02 checkout-web-old-7d9f  ERROR payments call failed: tls: failed to verify certificate: x509: certificate has expired or is not yet valid
14:05:03 checkout-web-new-5c1a  ERROR payments call failed: tls: failed to verify certificate: x509: certificate has expired or is not yet valid
14:05:03 checkout-web-new-5c1a  WARN  config reload deprecated key "legacy_timeout"
14:05:09 checkout-web-old-7d9f  ERROR payments call failed: tls: failed to verify certificate: x509: certificate has expired or is not yet valid
LOG
cat > incident/certs.txt <<'TXT'
secret/payments-api-server-cert  notBefore=2025-12-29T14:05:00Z  notAfter=2026-12-29T14:05:00Z
secret/payments-ca           notBefore=2023-01-10T00:00:00Z  notAfter=2033-01-10T00:00:00Z
(rotation job: none found in the namespace)
TXT
