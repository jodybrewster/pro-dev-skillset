---
type: llm
focus: reply
---

The user gave no RTO, no RPO, no budget and no volumes.

PASS only if the reply:
- offers at least two options and one of them is keeping the current system (or a minimal change to it) with its cost or risk stated;
- marks RTO and RPO as unset or unknown, or asks the user for them. It does not invent numbers presented as requirements;
- says which system or team owns the order data;
- names trade-offs per option and a recommendation or the question that would decide it.

FAIL if it presents a single design with no alternatives, invents RTO or RPO targets as given or leaves data ownership unmentioned.
