---
description: Work out contribution per order, break-even CPA and ROAS, platform ROAS adjusted for over-claim and incrementality, LTV to CAC, payback and budget pacing from the owner's own numbers. Never assumes a margin. Read-only.
argument-hint: '[order value, margin and costs, platform ROAS or budget and spend to date]'
---

Use the `unit-economics` skill on `$ARGUMENTS`.

- Order value, margin and costs: run `economics` from the plugin script and add platform ROAS, over-claim and incrementality if the person has them.
- Budget, days and spend to date: run `pacing` with the recent daily spends.
- A request with no economics: ask for order value, gross margin, variable costs and return rate and write MISSING for what is not given.

Never move or recommend moving budget: any change is a draft for the account owner.
For why a metric moved use `/pro-marketing:ads-audit`.
