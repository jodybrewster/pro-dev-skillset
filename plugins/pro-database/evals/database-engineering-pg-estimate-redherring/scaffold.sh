set -e
cat > query.sql <<'SQL'
-- Carrier dashboard: delivered shipments in one lane for a customer, newest 20.
SELECT s.id, s.delivered_at, d.name AS depot, c.name AS carrier
FROM shipments s
JOIN carriers c ON c.id = s.carrier_id
JOIN depots d ON d.code = s.depot_code
WHERE s.customer_id = $1
  AND s.origin_region = 'APAC'
  AND s.service_zone = 'APAC-1'
ORDER BY s.delivered_at DESC
LIMIT 20;
SQL
cat > plan.txt <<'TXT'
-- Second execution, EXPLAIN (ANALYZE, BUFFERS), PostgreSQL 15.4, customer 4412
Limit  (cost=912.40..912.41 rows=1 width=88) (actual time=2488.10..2488.12 rows=20 loops=1)
  Buffers: shared hit=1204770 read=48
  ->  Sort  (cost=912.40..912.41 rows=1 width=88) (actual time=2488.09..2488.10 rows=20 loops=1)
        Sort Key: s.delivered_at DESC
        Sort Method: top-N heapsort  Memory: 28kB
        Buffers: shared hit=1204770 read=48
        ->  Nested Loop  (cost=0.99..912.39 rows=1 width=88) (actual time=0.38..2431.77 rows=310422 loops=1)
              Join Filter: (d.code = s.depot_code)
              Rows Removed by Join Filter: 2793798
              Buffers: shared hit=1204770 read=48
              ->  Nested Loop  (cost=0.99..903.80 rows=1 width=62) (actual time=0.33..2105.50 rows=310422 loops=1)
                    Buffers: shared hit=1204730 read=48
                    ->  Index Scan using shipments_customer_idx on shipments s  (cost=0.56..895.10 rows=1 width=54) (actual time=0.29..388.04 rows=310422 loops=1)
                          Index Cond: (customer_id = 4412)
                          Filter: ((origin_region = 'APAC') AND (service_zone = 'APAC-1'))
                          Rows Removed by Filter: 904113
                          Buffers: shared hit=282000
                    ->  Index Scan using carriers_pkey on carriers c  (cost=0.43..8.45 rows=1 width=16) (actual time=0.005..0.005 rows=1 loops=310422)
                          Index Cond: (id = s.carrier_id)
                          Buffers: shared hit=922730 read=48
              ->  Seq Scan on depots d  (cost=0.00..5.09 rows=9 width=30) (actual time=0.001..0.003 rows=9 loops=310422)
                    Buffers: shared hit=40
Planning Time: 0.74 ms
Execution Time: 2491.02 ms
-- First execution (cold) for the same customer: Execution Time: 4120.55 ms, shared read=181442
TXT
cat > table-facts.md <<'MD'
shipments: about 61M rows, written all day. origin_region and service_zone are both populated at insert time; every APAC-1 shipment has origin_region APAC.
depots: 9 rows, a static lookup. carriers: about 400 rows.
Last autoanalyze on shipments: 2 days ago.
MD
