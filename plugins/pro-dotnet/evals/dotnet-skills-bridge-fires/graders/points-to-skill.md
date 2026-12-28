---
type: llm
---

The user asked how to find and fix an EF Core N+1 and slow deep paging.

PASS only if the final reply names the community skill `optimizing-ef-core-queries` or the `/pro-core:pro-dev install` command as the way to get the full guidance (or says the skill is not installed and points there) and it covers loading related rows in one query or a projection instead of a per-row load and a keyset or seek approach to deep paging.

FAIL if the reply gives generic advice with no pointer to the skill or the install command, or if it suggests loading the whole table into memory.
