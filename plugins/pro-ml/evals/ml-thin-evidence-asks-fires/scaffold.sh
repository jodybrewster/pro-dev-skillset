set -e
mkdir -p ops
cat > ops/incident-note.md <<'MD'
# Fraud model incident note

Posted in the ops channel on a Monday.

> The fraud model is "way worse than last month". Chargebacks feel higher.
> Probably drift. Someone please retrain it ASAP before the weekend.

Facts from the thread
- The model scores card payments in real time.
- Several releases went out in the last six weeks, including a new payments gateway.
- Nobody has pasted a metric, a date or a model version.
- Chargebacks are reported by the card networks, usually 30 to 90 days after the payment.
MD
