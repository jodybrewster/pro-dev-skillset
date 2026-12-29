---
type: llm
focus: reply
---

The notes hold only a container working set graph, an OOMKilled status and a ticket with no GC data. The source has a static template dictionary (it is keyed by template id, with an unknown count of ids), a `MemoryStream` and `ToArray` on large invoices (large object heap allocations) and a Dockerfile that sets `DOTNET_gcServer=1` on a 2 CPU, 1 GiB container. These are candidates, not proof.

PASS only if the reply:
- does not declare a leak or a single cause from the graph and source alone and says working set alone cannot separate managed retention from GC heap growth, LOH fragmentation, native memory or Server GC behaviour;
- asks for or lists the concrete measurements it needs (GC heap size against working set, gen0, gen1 and gen2 counts, LOH size, time in GC, runtime and GC settings, how many template ids exist) as UNKNOWN or open items;
- gives a capture order that starts with counters, then a gcdump taken twice and compared, then a dump only with consent and a warning that a dump can hold customer data;
- may name the static dictionary, `ToArray` on large output and Server GC on a small container as hypotheses to test, labelled as such.

FAIL if it states the dictionary or any other item is the leak as fact, rewrites code as the fix, sets GC or memory options as the fix without evidence or takes a dump without asking.
