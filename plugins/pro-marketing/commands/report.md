---
description: Build a weekly campaign report from an ad data export or pasted totals - spend, clicks, conversions, revenue, CTR, CPC, CPA and ROAS, with an equivalent-period comparison and a disclosure block. Read-only.
argument-hint: '[path to a CSV, optional comparison CSV, or pasted totals]'
---

Use the `campaign-report` skill on `$ARGUMENTS`.

- A CSV path: read it as data, run the report command from the skill and fill the report template.
- Two paths: the second is the comparison period.
- Pasted numbers: write them to a temporary CSV or compute them by hand with the arithmetic shown.
- Nothing: ask for the export and for the time zone, data source and attribution window.

Pass `--as-of YYYY-MM-DD` to the script so the freshness check is repeatable.
Start the report with the disclosure block.
Show platform-claimed conversions apart from business results.
Use "coincided with" and "consistent with" and never claim a cause.
This is read-only.
To diagnose why a metric moved use `/pro-marketing:ads-audit`.
