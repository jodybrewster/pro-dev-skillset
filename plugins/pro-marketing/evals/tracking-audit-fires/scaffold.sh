set -e
cat > events.csv <<'CSV'
event_name,timestamp,transaction_id,source,value,currency,attribution_window
purchase,2026-11-02T10:00:00Z,T-1001,platform-a,40.00,USD,7d
purchase,2026-11-02T10:00:00Z,T-1001,platform-b,40.00,USD,1d
purchase,2026-11-02T10:00:00Z,T-1001,analytics,40.00,USD,
Purchase,2026-11-03T11:30:00Z,T-1002,analytics,25.00,USD,
purchase,2026-11-03T12:00:00Z,T-1003,platform-a,60.00,USD,7d
purchase,2026-11-03T12:00:05Z,T-1003,platform-a,60.00,USD,7d
purchase,2026-11-04T09:15:00Z,,platform-b,15.00,,1d
order-complete,2026-11-04T14:00:00Z,T-1004,analytics,80.00,USD,
CSV
cat > events.json <<'JSON'
{"events":[{"name":"purchase","required":["transaction_id","value","currency"]}]}
JSON
