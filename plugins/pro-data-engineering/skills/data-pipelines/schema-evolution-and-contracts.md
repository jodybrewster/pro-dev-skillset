# Schema evolution and data contracts

## Classify the change

| Change | Safe for existing readers | Notes |
| --- | --- | --- |
| Add a nullable column | Usually | Readers that select all columns or map by position can still break |
| Add a required column | No | Needs a default or a coordinated release |
| Widen a type (int to bigint) | Often | Check every reader and the file format |
| Narrow a type or change a type family | No | Treat as a breaking change |
| Rename a column | No | Add the new name, dual publish, then remove the old name |
| Remove a column | No | Same path as rename |
| Change meaning without changing shape | No | The hardest to see: a status code reused, a currency changed, a unit changed |
| Change the grain or key | No | Every consumer that joins or counts is affected |

Meaning changes and grain changes are the expensive ones because no schema check sees them.
A contract that names grain, key and units catches some of them in review.

## Drift policy per dataset

Pick one and write it down.

1. Fail the load.
   Right for datasets that feed money or compliance numbers.
2. Quarantine the new columns or the failing rows and load the rest.
   Right when partial data is still useful and someone watches the quarantine.
3. Evolve the target schema automatically for additive changes only.
   Right for raw layers.
   Never for modelled layers.

Whatever the choice, a changed schema must produce a visible event, not a silent drop.
A load that "succeeds" after ignoring a renamed column is the typical incident.

## What a contract states

A data contract is an agreement between a producer and its consumers.
It is useful when it is short and checked by a machine.

- Schema: names, types, nullability.
- Semantics: grain, business key, units and currency, the meaning of status values.
- Quality rules: uniqueness of the key, not-null columns, accepted values, referential integrity.
- Timeliness: the freshness expectation the owner states and how it is measured.
- Ownership: a named team and a way to reach it.
- Change process: how long a breaking change is announced and how versions coexist.

Do not invent the freshness or availability numbers.
Write "UNSET: the owner has not stated it" and ask.

## Producers and consumers

- The producer owns publishing the contract and testing against it before release.
- The consumer owns checking that what it reads still fits the contract and failing loudly when not.
- Test at the boundary: a contract test in the producer's CI and a staging check in the consumer's pipeline.
- Keep the raw layer a faithful copy.
  Apply contract checks when moving to the cleaned layer so the raw layer can always be replayed.

## Versioning

- Publish a new version beside the old one for a stated window.
  Model versions in dbt and versioned views or tables elsewhere do this.
- Move consumers one by one and keep a list of who is on which version.
- Remove the old version only after the list is empty or the announced date passes.

## Nulls, defaults and enums

- Null, empty string, zero and a sentinel like -1 mean different things.
  Normalise in the cleaned layer and document the choice.
- A new enum value must be handled by every consumer.
  A `CASE` with no `ELSE` silently turns it into null.
- Timestamps need a time zone and a stated clock.
  A local time with no zone is a late-event bug waiting for daylight saving.
