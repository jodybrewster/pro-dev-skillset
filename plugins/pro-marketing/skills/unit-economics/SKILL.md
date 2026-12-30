---
name: unit-economics
description: Work out whether paid media is profitable from the owner's own economics - contribution margin per order, break-even CPA and break-even ROAS, platform ROAS adjusted for over-claim and incrementality, LTV to CAC and payback, budget pacing and month-end spend projection and simple spend forecasts. Use for "what is our break-even ROAS", "is this ROAS profitable", "are we on pace to spend the budget", "what CPA can we afford", "LTV to CAC", "payback period" or "forecast next month's spend and revenue". Never assumes a margin or a benchmark. Read-only arithmetic. Not for the weekly performance report, diagnosing why a metric moved or tax and accounting advice.
---

# Unit economics

Announce: "Using unit-economics to work from the numbers you supply. Nothing here is a benchmark."

The arithmetic runs in the plugin script (`economics` and `pacing`).
The owner supplies every economic input.
This skill never assumes a margin, a lifetime value or an industry norm.

## When to use

- A ROAS or CPA is quoted and someone asks if it makes money.
- A target CPA or ROAS must be set.
- A spend plan needs a pace check or a month-end projection.
- A CAC and LTV are known and the question is payback.

## When to stay quiet

- Why CPA rose or fell: `ads-audit`.
- A plain weekly report: `/pro-marketing:report`.
- Tax, accounting, pricing strategy or investor models.
- Anything needing data the person has not given: ask for it.

## Inputs to ask for

Ask for each one and write MISSING if it is not given.
Never fill one from a benchmark.

1. Average order value on the same basis as the platform's revenue (with or without tax and shipping: ask which).
2. Gross margin after cost of goods, as a share.
3. Other variable costs per order: payment fees, fulfilment, packaging, shipping paid by the seller, as a share or per order.
4. Return or refund rate.
5. Platform ROAS and the platform's attribution window.
6. Over-claim: platform conversions divided by deduplicated business conversions for the same dates, if known.
7. Incrementality from a test, if one exists.
8. New customers, repeat rate, contribution per customer per month and the lifetime horizon, if LTV is in play.
9. Budget, dates and daily spend to date, if pacing is in play.
10. The currency every money input is in.
    Order value, costs, spend, CAC, LTV and budget must all be in one currency: the engine refuses a value written with a symbol or code and never converts.
    Name the currency with `--currency <ISO>` (for example `--currency EUR`) so the output carries it.
    If inputs arrive in two currencies, ask for them converted, with the rate source and date stated, before running the engine.

## Steps

1. Restate the unit: per order, per lead or per customer.
   A lead business needs lead-to-customer rate and value per customer before any ROAS: ask and use the lead path in [break-even-and-contribution.md](break-even-and-contribution.md).
2. Run `economics` with the supplied inputs.
   Read [break-even-and-contribution.md](break-even-and-contribution.md) for the interpretation, including why a platform ROAS above break-even can still lose money.
3. For LTV and CAC, read [ltv-cac-payback.md](ltv-cac-payback.md) before stating a ratio or a payback.
4. For pacing and forecasts, run `pacing` and read [pacing-and-forecasting.md](pacing-and-forecasting.md).
5. State the call as one of PROFITABLE, LOSS-MAKING, BREAK-EVEN or CANNOT TELL, with the margin of safety and the inputs it rests on.

## Decision criteria

- A conclusion that rests on platform ROAS taken at face value is labelled optimistic.
- Platform ROAS above break-even is not a profit claim until over-claim and incrementality are accounted for or stated as missing.
- A target ROAS or CPA is set from break-even plus the margin the owner wants, never from a competitor's number.
- LTV counts contribution, not revenue.
- A forecast is a range with its assumptions listed, never a single number.
- Mark inputs as owner-supplied, derived or MISSING in the output.

## Example

Order value 80, margin 55 percent, fees 8 percent of revenue, 6 per order fulfilment, returns 12 percent.
Net revenue per order is 70.40.
Contribution before ads is 70.40 times (0.55 minus 0.08) minus 6, which is 27.09.
Break-even CPA is 27.09 and break-even ROAS is 80 divided by 27.09, which is 2.95.
The platform shows ROAS 3.2, so it looks 8 percent above break-even.
The platform claims 1.4 conversions per business conversion and a lift test found 70 percent incrementality.
Adjusted ROAS is 3.2 divided by 1.4 times 0.7, which is 1.6.
Each unit of spend then loses about 0.46 of contribution.
Call: LOSS-MAKING on these inputs, confidence medium because the two adjustment factors come from different periods.
Ask for the same-period business count before acting.

## Failure modes

- Using revenue where contribution is needed.
- Applying gross margin only and ignoring returns and variable costs.
- Using a margin the person did not state.
- Calling LTV:CAC healthy from a revenue-based LTV.
- Comparing a platform ROAS with a break-even built on a different revenue basis.
- A pacing call early in the period from a run rate of one or two days.
- Presenting a point forecast as a fact.

## Verification

- Every number is traceable to an owner input or the script output.
- MISSING inputs are listed, not estimated.
- The reply says whether it used platform figures at face value.
- No recommendation moves budget: any change is a draft for the account owner.

## Output

1. Inputs table: value, source (owner, derived or MISSING).
2. Script results: contribution per order, break-even CPA and ROAS, adjusted ROAS, margin of safety.
3. The call and its confidence rule.
4. What would change the call and the one next step.

Sources are in [sources.md](sources.md).
