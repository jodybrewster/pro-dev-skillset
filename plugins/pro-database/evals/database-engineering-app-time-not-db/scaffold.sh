set -e
cat > trace.json <<'JSON'
{
  "endpoint": "GET /quote/7731",
  "total_ms": 3412,
  "spans": [
    {"name": "auth.verify", "ms": 6},
    {"name": "db.query SELECT * FROM quotes WHERE id = $1", "ms": 4, "rows": 1, "index": "quotes_pkey"},
    {"name": "db.query SELECT * FROM quote_lines WHERE quote_id = $1", "ms": 5, "rows": 12},
    {"name": "http.post https://rates.partner.example/v2/price", "ms": 3290, "retries": 2, "timeout_ms": 1500},
    {"name": "serialize", "ms": 11}
  ]
}
JSON
