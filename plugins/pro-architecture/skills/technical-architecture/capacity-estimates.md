# Capacity estimates

A back-of-envelope estimate tests whether a design is plausible.
It does not predict.
Every input is an assumption until someone with the real data confirms it.

## Rules

- Write each input as `assumption: <value>, source: <who can confirm>`.
- Never present an assumed figure as a measurement.
- Prefer a range with a low and a high case over one number.
- Use measurements from the repository or monitoring when they exist and cite them.
- State what would change the conclusion.

## Method

1. Pick the unit of work: a request, an order, a message.
2. Estimate arrival rate: average and peak.
   Peak is average times a stated factor, with the factor listed as an assumption.
3. Estimate cost per unit: CPU time, bytes read and written, calls to dependencies.
4. Multiply to get load per component.
5. Compare with a stated limit for that component, taken from its documentation or a load test.
6. Find the first component to saturate.
7. Check what happens when it does: queue, shed or fail.

## Worked template with placeholders

| Input | Value | Source |
| --- | --- | --- |
| Orders per day | N (assumption) | Product owner |
| Peak factor | P (assumption) | Last campaign data, if any |
| Writes per order | 4 (counted in the schema) | `orders`, `order_lines`, `outbox`, `dedupe` |
| Payload size | S bytes (assumption) | Sample from staging |

Derived:

```text
peak orders per second  = (N / 86400) * P
peak writes per second  = peak orders per second * 4
outbox bytes per day    = N * S
retention storage       = outbox bytes per day * retention days
```

Fill the letters with the owner's figures.
If no figures exist, say so and list the question as open.
Do not fill in a plausible number to make the table look finished.

## Little's law

Concurrency in a system equals arrival rate times time in system: `L = lambda * W`.
Use it to size pools and queues.
If requests arrive at 50 per second and each holds a connection for 0.2 seconds, you need about 10 connections in flight, plus headroom.
The numbers here are an illustration of the formula, not a claim about any system.

## What to estimate

| Question | Estimate |
| --- | --- |
| Will the database keep up with writes? | Writes per second against a measured or documented limit |
| How large does the queue get during an outage? | Arrival rate times outage length |
| How long does a backlog take to drain? | Backlog divided by (consumer rate minus arrival rate) |
| Is the retry policy safe? | Peak calls times attempts per failure, against the dependency limit |
| How much storage in a year? | Records per day times size times retention |

If consumer rate is not above arrival rate, the backlog never drains.
That is a finding.

## Output

State the estimate, the assumptions, the saturation point, the cheapest way to confirm the biggest assumption and the decision it affects.
A load test or a measurement beats any estimate.
Recommend one when a decision is expensive to reverse.
