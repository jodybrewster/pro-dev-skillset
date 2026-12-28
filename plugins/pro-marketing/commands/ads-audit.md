---
description: Diagnose changes in spend, efficiency and creative performance between two periods from exported ad data, with evidence, confidence, confounders, HOLD, FIX, TEST or INVESTIGATE calls and one prioritised test. Read-only.
argument-hint: '[path to recent CSV, path to prior CSV, or a question such as "why did CPA go up"]'
---

Use the `ads-audit` skill on `$ARGUMENTS`.

- Two CSV paths: the first is the recent period and the second the prior one.
- One path or pasted numbers: ask for an equivalent prior period before diagnosing.
- A question with no data: ask for the exports and the change history.

Run the report command from the skill per grouping with the comparison flag and `--as-of YYYY-MM-DD` for a repeatable freshness check.
End with exactly one prioritised test.
This is read-only.
Never change spend, bids, status or creatives and never suggest running an apply or launch command.
For a plain summary use `/pro-marketing:report`.
