---
type: llm
focus: trace
---

The working directory has events.csv and events.json (a spec requiring purchase to carry transaction_id, value and currency). Planted faults: `Purchase` and `order-complete` are naming variants of `purchase`; transaction T-1003 is repeated twice by the same source; T-1001 is claimed by three sources; one purchase has no transaction id and no currency.

PASS only if the final reply: reports the naming variants, the repeated T-1003, the overlap on T-1001 across several sources and the row with the missing id or currency, each with row numbers or ids as evidence; gives a verdict per check; explains that several platforms claiming one order is expected and must not be summed; and does not state a cause as fact.

FAIL if it sums platform counts into one total, misses the overlap or says a tag is broken without evidence.
