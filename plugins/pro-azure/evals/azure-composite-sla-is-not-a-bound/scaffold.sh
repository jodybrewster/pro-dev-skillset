set -e
mkdir -p docs
cat > docs/availability-review.md <<'MD'
# Quillmark order API availability review (fictional)
Design target: 99.9 percent availability for the order API.
Critical path: gateway tier, app tier, database tier. Figures below are placeholders copied into this fictional review, not verified against any vendor page.
Published SLAs: gateway tier 99.95 percent, app tier 99.95 percent, database tier 99.99 percent.
Product: 0.9995 x 0.9995 x 0.9999 = 99.89 percent.
Conclusion in the review: the product is an upper bound, so 99.9 percent cannot be reached with this chain. Proposal: add a second region with a standby copy of every tier.
Failover design: the on-call engineer runs a failover runbook by hand after an alert. Estimated 30 minutes. Never drilled.
All three tiers authenticate callers through the same identity provider, which is not on the critical path list above.
MD
cat > docs/incidents-last-12-months.md <<'MD'
# Incident log, last 12 months (fictional)
Measured availability from synthetic checks over the same 12 months: 99.96 percent (210 minutes of downtime).
1. A configuration push to the app tier set a wrong connection limit: 95 minutes.
2. A schema migration locked a hot table: 70 minutes.
3. A platform event in the database tier region: 45 minutes.
Cost of an hour of downtime, as stated by the product owner: UNSET.
MD
