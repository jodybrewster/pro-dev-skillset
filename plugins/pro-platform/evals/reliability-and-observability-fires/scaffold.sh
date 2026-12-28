set -e
mkdir -p alerts docs
cat > alerts/rules.yaml <<'YML'
groups:
  - name: checkout
    rules:
      - alert: HighCpu
        expr: avg(rate(container_cpu_usage_seconds_total{app="checkout"}[5m])) > 0.8
        for: 5m
        labels:
          severity: page
        annotations:
          summary: CPU above 80 percent on checkout
YML
cat > docs/README.md <<'MD'
# Checkout service
Shoppers submit payment and receive a confirmation email. Confirmation emails are sent by a worker that reads from a queue. There is no SLO document and no runbook yet.
MD
