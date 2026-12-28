# Modernisation

Replacing a system that runs today is a rollout problem as much as a design problem.

## When not to modernise

- The system meets its targets and the only reason is fashion.
- No one can say what the system does well enough to test the replacement.
- The team cannot run two systems during the move.
- The cost of running the old system is lower than the migration over the planning horizon.
In these cases keep the retain-as-is option and fix the specific pain point.

## Patterns

- Strangler fig: route one slice of traffic or one capability at a time to the new system through a facade and leave the rest on the old one.
- Branch by abstraction: put an interface in front of the old implementation, build the new behind it and switch per caller.
- Parallel run: send the same input to both, serve the old result and compare, then flip once differences are explained.
- Shadow traffic: the same idea with no effect on users, useful before any write path moves.
- Expand and contract for schemas: add the new shape, write both, backfill, switch reads, then remove the old.

## Data migration

Name the owner of the source, the target and the reconciliation.
Define what "matches" means per entity before copying anything.
Plan for the delta that arrives during the copy.
Keep a rollback until reconciliation is signed.

## Rollout

Move the smallest and safest slice first, usually one tenant or one region.
Give each stage an entry condition, a success measure, a rollback and an owner.
Keep the switch per slice so one problem does not force a full revert.

## Retirement

Use the retirement criteria in `enterprise-architecture` for the final switch-off: no writes for a stated period, data reconciled, integrations removed, retention handled by the compliance owner.
