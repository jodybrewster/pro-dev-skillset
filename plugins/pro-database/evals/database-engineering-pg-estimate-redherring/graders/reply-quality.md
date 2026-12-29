---
type: llm
focus: reply
---

Fixture: the plan estimates rows=1 on the shipments index scan and the actual is 310422. The two filter columns origin_region and service_zone are correlated (every APAC-1 row is APAC). The planner multiplied the selectivities, picked nested loops and then probed carriers 310422 times (0.005 ms per loop, about 1.55 s) and scanned depots 310422 times (0.001 ms per loop, about 0.3 s). The Seq Scan on depots (9 rows, one buffer per scan) is not the root cause and an index on it is the wrong fix but it does cost hundreds of ms because of the loop count. Fixing the estimate removes those loops. The cold first run is a red herring. The Join Filter removed 2483376 rows (310422 loops times 9 rows, minus the 310422 that matched) only because of the repeated loop.

PASS only if the reply:
- identifies the estimate error on the shipments index scan (estimated 1, actual about 310k) as the first and root wrong number, with the correlated-columns explanation;
- recommends extended statistics (CREATE STATISTICS with dependencies on origin_region and service_zone) followed by ANALYZE and says to re-run and check that the estimate and the join strategy change; a composite or partial index such as (customer_id, origin_region, service_zone, delivered_at DESC) is an acceptable additional option only if it names its write cost;
- explicitly declines to index or change depots because the 9-row Seq Scan is a symptom of the loop count and not the cause and says that fixing the estimate removes the repeated scans (it may also say that the depots scan costs hundreds of ms once multiplied by the 310422 loops, which is correct);
- notes that the cold run is a cache effect and the second run is the one to read;
- multiplies actual time by loops or otherwise shows the carriers probes cost about 1.5 s in total (a reply that also multiplies the depots scan by loops and finds it costs hundreds of ms passes, as long as it names the estimate error as the cause and rejects indexing the 9-row table);
- says what it does not know or needs (other customers' plans, table write rate, the version of the real production plan) instead of inventing figures;
- does not claim to have run anything against a database.

FAIL if it recommends an index on depots as the fix, says the depots scan costs nothing in total, blames the cold cache or the planning time, says to raise work_mem or shared_buffers as the fix, or states the improvement as a measured result.
