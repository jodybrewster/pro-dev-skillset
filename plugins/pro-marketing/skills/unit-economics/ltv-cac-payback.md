# LTV, CAC and payback

## Definitions to fix before any ratio

- CAC: marketing and sales cost to acquire a new customer in a period divided by new customers in the same period.
  State what cost is in it: ad spend only, spend plus agency and tools or fully loaded.
  Platform-reported new customers carry the over-claim: prefer a backend count.
- LTV: lifetime contribution per customer, not revenue.
  Revenue-based LTV flatters every ratio.
  The script converts revenue to contribution with the first-order margin when given `--ltv-revenue` and says so: repeat orders may have a different margin.
- Payback: months until cumulative contribution per customer equals CAC.

## Reading the ratio

LTV to CAC above 1 means a customer pays back eventually.
The common rule of thumb of 3 is a convention that varies with margin structure and capital: do not present it as a standard.
Ask the owner for their own threshold and the cash constraint.
A 5 to 1 ratio with a 30-month payback can be worse for a cash-constrained business than 2 to 1 with a 4-month payback.
Always give the ratio and the payback together.

## Cohort quality of the LTV figure

LTV needs repeat behaviour observed over a horizon.
Ask for the cohort curve: contribution per customer by month since first order, for cohorts at least as old as the horizon used.
A young business has no 3-year LTV: any figure is a projection, so state the horizon and the assumption that repeat rate holds.
Cohorts acquired through discounts or one channel behave differently from the average: segment if the data exists.
Survivorship: LTV from customers who stayed overstates the value of a new customer.

## Budget implications

CAC rises as spend scales (the marginal customer costs more than the average): the average CAC from a small budget does not predict the CAC of a doubled budget.
Ask for spend and customers by week to see the curve before projecting.
A marginal CAC above the LTV-based limit is the signal to stop scaling, even while the average still looks fine.
Do not recommend a budget move: describe the evidence the owner needs to decide.

## What the script does

`economics` with `--cac` (or `--spend` and `--new-customers`) and `--ltv` or `--ltv-revenue` returns CAC, LTV to CAC and, with `--monthly-contribution`, payback in months.
It flags LTV below CAC.
It does not forecast retention or discount cash flows: ask a finance owner for those.
