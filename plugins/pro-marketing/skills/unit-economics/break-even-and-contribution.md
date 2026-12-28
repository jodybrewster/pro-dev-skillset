# Contribution, break-even and the trap of platform ROAS

## The chain

Booked order value, less returns, gives net revenue.
Net revenue less cost of goods, payment fees, fulfilment and other variable costs gives contribution before ads.
Contribution before ads per order is the most a single order can spend on ads and break even.
That figure is the break-even CPA.
Break-even ROAS is the booked order value divided by that contribution.
It is the ROAS at which an order just pays for its own acquisition.

The basis must match.
If the platform books revenue with tax and shipping, the order value in the formula must include them too and the costs must be on the same basis.
Ask which basis the platform column uses before computing.

## Why platform ROAS can mislead

Platform ROAS is the platform's claim of revenue per unit of spend inside its own attribution window.
Four distortions push it above the real figure:

1. Over-claim: two platforms, or a platform and analytics, claim the same order.
   Convert with the ratio of platform conversions to deduplicated business conversions for the same dates.
2. Non-incremental conversions: customers who would have bought anyway.
   Brand search and retargeting are the usual cases.
   Only a lift test, geo test or holdout measures this: see `measurement-strategy`.
3. Attribution window and view-through: longer windows and view-based credit count more orders.
4. Revenue basis: order value that includes tax or shipping that is not margin.

Two distortions push it below the real figure: conversion lag (recent days are incomplete) and conversions the platform cannot see (consent loss, blocked tags, offline closes).
Name both directions.

## The check the script does

`economics` takes the platform ROAS, an optional over-claim ratio and an optional incrementality share and returns an adjusted ROAS.
When platform ROAS is above break-even and adjusted ROAS is below it, it raises `platform_roas_misleading`.
Report it as: "On the platform's number this is above break-even.
On the same numbers corrected for X and Y it is below."
Give the inputs for each correction and where each came from.
If a correction is missing, say the figure is the optimistic case.

## Margin of safety

Margin of safety is ROAS divided by break-even ROAS minus 1.
A margin of safety under about 10 percent is within the noise of every input: call it break-even.
That cut-off is a judgement to state, not a standard.
The script flags `near_break_even` inside plus or minus 10 percent and `--break-even-band` changes the band.
A target ROAS set at break-even leaves no room for overhead: ask the owner whether fixed costs and a profit target are to be covered and what contribution after ads they want.

## Lead and sales-led businesses

Use value per lead instead of order value.
Value per lead is lead-to-customer rate times contribution per customer, with a lag long enough to include the sales cycle.
Break-even CPL is value per lead.
Compare at the qualified stage: a cheap form fill with a 2 percent close rate can cost more per customer than a dear one at 10 percent.
State the lag: recent leads have not had time to close, so recent value per lead is understated.

## New versus existing customers

A first order that loses money can still be right if lifetime contribution pays back: see [ltv-cac-payback.md](ltv-cac-payback.md).
An ad that mostly reaches existing customers is not acquiring: ask for the new-customer share and treat the platform's figure as a claim.

## Discounts and promotions

A promotion lowers margin per order.
Recompute contribution with the promotional order value and cost, not the list price.
A target set before a sale is wrong during it.

## What to hand back

One table: each input, its source, the derived measure.
Then the call and the margin of safety.
Then the single next step: usually to get the missing correction (a same-period business count or a lift test), not to change spend.
