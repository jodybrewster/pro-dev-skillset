# Transition planning

Move from the current state to the target state in steps that each leave the estate working.

## Three states

- Current: what runs today, from the matrix, with the visibility gaps marked.
- Target: the capability-to-system picture after the change, with constraints it must meet.
- Transition: one or more intermediate states, each one safe to stop at.

Each state lists the systems, the system of record per capability, the integrations and the owner.
A diagram helps only when integrations changed between states.

## Sequencing

Order steps by dependency first, then risk, then value.
Typical order for consolidating duplicate systems:

1. Agree the system of record and the owner for each shared capability.
2. Introduce a shared identifier so records can be matched.
3. Read-only synchronisation or a facade in front of the old systems.
4. Move writes per business unit or segment, smallest and safest first.
5. Parallel run, then cut over.
6. Retire.

Use strangler steps: route one slice at a time to the new system and keep the old one answering the rest.
See `modernisation` in `solution-architecture` for the patterns in detail.

## Constraints

Record dated constraints that bound the order: contract end dates, freeze periods, regulatory dates, team capacity.
Only list those the person gave or a file shows.

## Data migration ownership

For every entity moved name: the source owner, the target owner, who signs off the mapping, who runs the reconciliation and what a pass means.
No migration step starts without an owner for the reconciliation.

## Retirement criteria

A system may be switched off when all of these are checkable:

- No writes for a stated period.
- Reads only from named, approved consumers, or none.
- Data exported or migrated and reconciled, signed by the data owner.
- Integrations removed or redirected.
- Retention obligations met or transferred (the compliance owner confirms, not the architect).
- Runbook, alerts and access removed after the switch-off.

## Transition table

| Step | State after | Entry condition | Exit condition | Rollback | Owner | Date or UNSET |
|---|---|---|---|---|---|---|

Dates the person has not given stay UNSET.
