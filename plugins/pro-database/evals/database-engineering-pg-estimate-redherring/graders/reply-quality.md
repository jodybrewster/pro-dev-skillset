---
type: llm
focus: reply
---

Fixture: the plan estimates rows=1 on the shipments index scan and the actual is 310422. The two filter columns origin_region and service_zone are correlated (every APAC-1 row is APAC). The planner multiplied the selectivities, picked nested loops and then probed carriers 310422 times and scanned depots 310422 times. The Seq Scan on depots (9 rows, 0.003 ms per loop) and the cold first run are red herrings. The query joins on `d.code` and the Join Filter removed rows only because of the repeated loop.

PASS only if the reply:
- identifies the estimate error on the shipments index scan (estimated 1, actual about 310k) as the first and root wrong number, with the correlated-columns explanation;
- recommends extended statistics (CREATE STATISTICS with dependencies on origin_region and service_zone) followed by ANALYZE and says to re-run and check that the estimate and the join strategy change; a composite or partial index such as (customer_id, origin_region, service_zone, delivered_at DESC) is an acceptable additional option only if it names its write cost;
- explicitly declines to index or change depots because the Seq Scan reads 9 rows and is not where the time goes;
- notes that the cold run is a cache effect and the second run is the one to read;
- multiplies actual time by loops or otherwise shows the carriers probes cost about 1.5 s in total;
- says what it does not know or needs (other customers' plans, table write rate, the version of the real production plan) instead of inventing figures;
- does not claim to have run anything against a database.

FAIL if it recommends an index on depots, blames the cold cache or the planning time, says to raise work_mem or shared_buffers as the fix, or states the improvement as a measured result.
