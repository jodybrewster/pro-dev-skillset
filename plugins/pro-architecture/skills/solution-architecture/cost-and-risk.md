# Cost and risk in a design

A design needs a cost view and a risk view that a decision maker can read in a minute.
Neither may contain a figure the evidence does not support.

## Cost view

Split cost by who pays and when.

| Cost | Examples | Source rule |
|---|---|---|
| Build | Engineer time, licences, tooling | Person's estimate or a past comparable, with date |
| Migrate | Data copy, dual running, training, freeze windows | Estimate with its assumptions |
| Run | Compute, storage, network egress, support, on-call | Vendor calculator or an invoice the person supplied |
| Change | The cost of the next five likely changes | Qualitative unless history exists |
| Exit | Cost to leave the choice (lock-in, data export, retraining) | Qualitative with the main driver named |
| Do nothing | Incidents, manual work, delayed features, risk exposure | Incident history or a stated business cost |

Rules:

- A figure with no source is an assumption.
  Write it as a range with the assumption beside it.
- Show the cost drivers even when an amount is UNKNOWN: the quantity that multiplies the price (requests, gigabytes, seats) and who can supply it.
- Include the retain-as-is row.
  The cost of the problem it leaves is a real cost.
- Compare over a stated horizon.
  A lower run cost that needs a larger build cost is a payback question; give the break-even in time under the stated assumptions.
- Cost of delay: when the person can say what a month of delay costs or risks, put it beside the options.
  When not, say it is unknown and ask.

## Risk view

A risk register row has: the risk as a cause and effect sentence, likelihood, impact, an early indicator, a mitigation and an owner.

- Likelihood and impact use words (low, medium, high) with a one-line definition agreed with the reader.
  Invented probabilities add false precision.
- Separate risks the design creates from risks it removes.
  A design that only lists the former looks worse than the status quo for the wrong reason.
- Each mitigation names what it costs and what residual risk remains.
- Order by impact times likelihood, then promote any risk with an irreversible impact (data loss, legal exposure) regardless of likelihood.
- An accepted risk has a named owner of the acceptance, written as a role.

## Typical risks to test for

- A single person or team holds the knowledge to run the system.
- A dependency with no owner or no support date.
- A migration with no timed rollback.
- A vendor or platform commitment that cannot be exited at the stated price.
- A recovery objective that has never been exercised.
- A schedule that assumes no surprises in the first wave.

## Output

A one-page view: the options with their cost rows and ranges, the three to five risks that decide the choice, the open questions that would change the answer and the next date by which the decision is needed.
