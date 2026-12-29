set -e
cat > report.sql <<'SQL'
-- Revenue by category, read by the finance report.
SELECT c.category, SUM(f.amount_cents) AS revenue_cents
FROM fact_order_line f
JOIN bridge_product_category c ON c.sku = f.sku
GROUP BY c.category;
SQL
cat > load_merge.sql <<'SQL'
-- nightly_load step 3: staging to fact. Business key is (order_id, line_no); higher version wins.
MERGE fact_order_line AS t
USING (SELECT * FROM stg_order_line) AS s
  ON t.order_id = s.order_id AND t.line_no = s.line_no
WHEN MATCHED AND s.version > t.version THEN UPDATE SET qty = s.qty, unit_cents = s.unit_cents, amount_cents = s.qty * s.unit_cents, version = s.version
WHEN NOT MATCHED THEN INSERT (order_id, line_no, version, sku, qty, unit_cents, amount_cents) VALUES (s.order_id, s.line_no, s.version, s.sku, s.qty, s.unit_cents, s.qty * s.unit_cents);
SQL
cat > nightly_load.log <<'TXT'
2026-03-04T01:00:02Z step=copy_source_to_stg attempt=1 status=failed reason=timeout
2026-03-04T01:05:10Z step=copy_source_to_stg attempt=2 status=failed reason=timeout
2026-03-04T01:11:44Z step=copy_source_to_stg attempt=3 status=ok rows=6
2026-03-04T01:12:30Z step=merge_stg_to_fact status=ok inserted=5 updated=1 matched_same_version=0
2026-03-04T01:12:41Z step=refresh_semantic_model status=ok
TXT
cat > fact_profile.txt <<'TXT'
-- run 2026-03-04 after the load
SELECT COUNT(*) AS rows, COUNT(DISTINCT order_id || '|' || line_no) AS distinct_keys, SUM(amount_cents) AS total_cents FROM fact_order_line;
rows | distinct_keys | total_cents
7    | 7             | 24600

-- the ledger total for the same orders, from the finance system: 24600
TXT
cat > bridge_product_category.csv <<'CSV'
sku,category,weight_bp
SKU-ESP,Coffee,10000
SKU-MUG,Merch,10000
SKU-GIFT,Gifts,5000
SKU-GIFT,Coffee,5000
CSV
cat > report_output.txt <<'TXT'
category | revenue_cents
Coffee   | 21000
Gifts    | 12000
Merch    | 3600
total    | 36600   (finance ledger: 24600)
TXT
