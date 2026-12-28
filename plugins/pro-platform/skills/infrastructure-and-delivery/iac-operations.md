# Infrastructure as code operations

Detail for [SKILL.md](SKILL.md) and an extension of [iac.md](iac.md).
Command names and state formats change between tool versions.
Check the Terraform and Bicep documentation for the version in use (see [sources.md](sources.md)).
State-changing commands are described so a person can decide; this guidance never runs them.

## Layout and blast radius

Split state by how often it changes and who owns it, so one apply cannot touch everything.

| Boundary | Reason | Signal that the split is wrong |
| --- | --- | --- |
| Network and identity foundations apart from applications | Rare, high-impact changes need stricter review | An application change plan shows network resources |
| One state per environment | Prod must not share a lock with dev | A dev apply blocks prod |
| Per team or service for application stacks | Owners can change their own without asking | Cross-team plan conflicts |
| Data stores apart from compute | Deleting compute must never threaten data | A plan that destroys and recreates a database on a rename |

Remote state with locking is the floor.
Access to state is access to its secrets, so restrict read as well as write.

## Reading a plan or what-if like a reviewer

1. Count first: adds, changes, destroys.
   Any destroy of a stateful resource stops the review.
2. Look for replacement hidden in a "change": a forced-new attribute shows as destroy and create.
3. Read the changed values for identity, networking and encryption settings: a rule widened to the whole internet or a key replaced.
4. Compare to the intent: every line in the plan should be explained by the pull request description.
5. Treat "known after apply" on a referenced attribute as unknown downstream effect.
6. A plan produced against a different state, version or variable file than the apply is not the plan; apply from the saved plan artifact where the tool allows it.

Bicep what-if reports create, modify, delete and "no change" with noise for some properties.
Learn the resource types that report false modifications so reviewers do not train themselves to ignore the output.

## State operations (decision, not recipe)

| Need | Preferred | Why |
| --- | --- | --- |
| Rename or move a resource in code | A declarative moved or refactoring block | Reviewable and replayable by every environment |
| Adopt an existing resource | A declarative import block with a plan | The plan shows what will change after adoption |
| Remove from management without deleting | A removed block with destroy disabled | Intent is in code |
| Repair a corrupted or lost state | Restore from the state backend's versioning, then plan | Hand-editing state is the last resort and needs a second person |
| Break a stuck lock | Confirm no run is active, then force-unlock with the lock id | A lock held by a live run protects you |

An imperative state command run on a laptop leaves no record in code review.
When one is unavoidable, record the command and the reason in the pull request.

## Drift

- Detect on a schedule with a read-only plan per environment and alert on a non-empty diff.
- Classify each drift: a manual hotfix to keep (codify it), a change to revert (apply), or an attribute the platform mutates (ignore with a stated reason).
- A broad `ignore_changes` is a silent hole.
  Scope it to one attribute and comment why.
- Fix the cause: if people edit by hand because the pipeline is slow, the pipeline is the bug.

## Modules and versioning

- A module is an interface: inputs, outputs and a promise.
  Version it, pin consumers to a version and write a changelog for breaking changes.
- Avoid wrapper modules that mirror a provider resource one for one; they hide options and add upgrade work.
- Provider upgrades are changes: read the upgrade guide, run a plan on every environment, expect replacements.
- Commit the provider lock file.
- Test modules: static validation and policy checks on every PR, an ephemeral real apply for the few modules where behaviour matters, then destroy.

## Secrets and sensitive values

- Do not put secrets in variables files or in state by design.
  Pass references to a secret store and read at runtime.
- Mark outputs sensitive but remember that state still holds them.
- Rotate anything that has appeared in a plan log, a state file readable by many or a pull request.

## Bicep specifics

- Deployment scope matters: resource group, subscription, management group or tenant, with different permissions.
- Deployment stacks can manage the lifecycle of what a deployment created, including deletion of removed resources, with deny settings; read what unmanaged-resource behaviour is configured before enabling delete.
- Parameter files per environment, with secrets from a vault reference.
- Incremental mode leaves unlisted resources alone; complete mode deletes them.
  Using complete mode by accident is a classic outage.

## Diagnosing a surprising plan

1. Did the provider or module version change?
2. Did a variable default change, or a data source return something different?
3. Did someone change the resource outside code (drift)?
4. Is the state the right one (workspace, backend key)?
5. Is the plan computed with the same credentials and region as the apply?

Red herring: "Terraform wants to destroy everything" right after a backend change.
Check that the new backend points at the existing state before anything else; an empty state makes every resource look new.

## What to ask when evidence is missing

- Where is state, who can read it and does it lock?
- Which environments exist and which identities apply to each?
- Is there a scheduled drift plan?
- What is the restore path for the state itself?

## Failure modes

- A shared state for dev and prod.
- An apply from a laptop with admin credentials.
- A module upgrade merged without a plan from every environment.
- `ignore_changes = all`.
- Complete-mode deployment run against a shared resource group.
