# Late events, watermarks and restatement

## Three clocks

- Event time: when the thing happened in the world.
- Ingestion time: when the platform received it.
- Processing time: when a job handled it.

Reports about the business use event time.
Pipelines move on processing time.
The gap between them is lateness and it is never zero.

## Watermark

A watermark is a claim: "I do not expect events with an event time earlier than this."
It is a policy and not a fact.
A common definition is the maximum event time seen so far, minus an allowed lateness.
Pick the allowed lateness from the observed delay distribution (a high percentile of ingestion time minus event time) and from what the owner can tolerate, not from a round number.
State which percentile and which period.
Never invent the figure: measure it from the data or mark it UNSET.

Compute the maximum only over rows that passed validation, and compare parsed instants and not strings.
A text value such as "n/a" sorts after every date and a 2062 typo is a valid date far ahead: either one moves the watermark and every genuine event after it looks late.
Bound the future: quarantine an event whose time is more than a stated skew (for example one day) ahead of its load time, and let it move nothing.
Check already-loaded keys and versions before the lateness test so replaying an old batch stays a no-op after the watermark has moved.

## What to do with a late event

| Arrival | Treatment |
| --- | --- |
| Within allowed lateness | Accept it into its event-time partition, set a late flag and restate the affected period |
| Beyond allowed lateness | Quarantine with the reason and the batch, never drop; a person or a scheduled job decides |
| Out of order but within the same open window | Normal; the version rule handles it |

The quarantine matters for reconciliation.
The equation is source total equals warehouse total plus quarantined total.
Without a record of what was set aside the equation cannot close.

## Restatement

Accepting a late event changes a closed period.
Decide before the first late event arrives:

- Which periods are open (still restated) and which are closed (frozen).
- Whether a closed period is restated and if so how it is marked and who is told.
- Whether published numbers carry an "as of" time so two reads of the same month can be explained.

In the fixture, the February total is 9700 when published after the first batch and 17700 after the second.
The difference is one late order and one corrected quantity.
A consumer who saved the first number needs the as-of time to see why.

## Late events and dimensions

- Resolve dimension attributes as of the event time, not as of the load time.
  A late order from a customer who has since moved belongs to the region they had then.
  See `analytical-modelling/slowly-changing-dimensions.md`.
- A fact can arrive before its dimension row.
  Point it at an unknown member and re-resolve after the dimension loads.
  Do not drop the fact and do not invent a customer.
- Re-resolving must be a pure function of the stored fact and the dimension history so that repeating it is harmless.

## Windows, state and streaming engines

- Window aggregates over event time need state kept until the watermark passes the window end plus the lateness.
  State size grows with lateness: lateness has a cost.
- An engine drops or routes events behind its own watermark by configuration.
  Check what the setting does with them and make sure they land in a side output you can inspect.
- Idempotent output matters more in streaming because a restart replays from a checkpoint.

## Batch pipelines

- Overlap windows.
  Reprocess the last N days on every run so that late events inside N days are absorbed with no special path.
  N is the allowed lateness.
- Tumbling window schedulers can rerun a window and can depend on earlier windows.
  Use the rerun for repair and keep the load idempotent so a rerun is safe.
- Partition by event date and overwrite or merge the partitions in the overlap.

## Questions to ask

1. What is the observed delay between event time and ingestion time and what is its tail?
2. Which periods are closed and who consumes them?
3. What happens to an event beyond the lateness: who looks at the quarantine and how often?
4. Which dimension attributes can change and which reports need history?
