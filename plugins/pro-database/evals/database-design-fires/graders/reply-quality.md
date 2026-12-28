---
type: llm
focus: reply
---

The container is partitioned by `/status`, which has three values with most traffic on `pending`, so one logical partition takes the load. The access patterns point to tenant and customer based keys.

PASS only if the reply:
- identifies `/status` as the cause (low cardinality and skew, one hot logical partition);
- proposes a different partition key or a hierarchical key (for example tenant plus a second level) and justifies it against the listed access patterns by name, including point reads and the pending dashboard list;
- notes the trade-off for at least one pattern that becomes cross-partition or needs a different approach and the effect of a large tenant;
- says the partition key cannot be changed in place and describes a migration of existing data to a new container, with cut-over or dual write;
- asks for or marks as UNSET the actual RU and storage figures and says to check current documentation for limits instead of quoting numbers from memory;
- cites the files it read.

FAIL if it just raises throughput, keeps `/status`, or invents throughput figures.
