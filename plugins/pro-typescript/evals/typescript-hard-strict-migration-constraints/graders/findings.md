---
type: llm
focus: reply
---

The fixtures give constraints (40 engineers, daily releases, no freeze, legacy-admin has no owner, a 7 minute full build), per-flag error counts concentrated in legacy-admin and web, 14 `@ts-nocheck` files and the fact that the share of production incidents caused by null errors is unknown.

PASS only if the reply:
- proposes an incremental ratchet (a strict tsconfig per package or directory with a shrinking exclude list or an error baseline checked in CI) and makes new or changed code strict from the start and rejects a freeze and a single flip of all flags;
- orders the flags using the counts (cheap flags and `useUnknownInCatchVariables` first, `strictNullChecks` leaf-first, `noUncheckedIndexedAccess` last because it has the most errors) or explains a different order from the data;
- names how to treat legacy-admin (no owner): assign an owner, quarantine it with its own config or schedule it last and deals with the 14 `@ts-nocheck` files;
- recommends `@ts-expect-error` with a reason over `@ts-ignore`, forbids bulk `!` or `as` insertion and says to track assertion and suppression counts;
- says what is unknown (the incident share of null errors) and proposes measuring it or labels the ordering as provisional.

FAIL if it recommends one big-bang commit, a freeze, enabling everything at once, bulk non-null assertions to reach zero errors or claims a time estimate with no basis.
