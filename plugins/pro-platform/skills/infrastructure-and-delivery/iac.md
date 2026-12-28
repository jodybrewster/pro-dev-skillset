# Infrastructure as code

Covers Terraform and Bicep.
Check current provider and tool documentation for syntax and limits.

## Module boundaries

- A module owns one thing a team can name: a network, a database, a service runtime.
- Inputs are few and typed.
  Outputs expose only what callers need.
- Do not wrap a single resource in a module that adds no policy.
- Keep composition (which modules, which environment) apart from the modules themselves.
- Version modules.
  Callers pin a version or a commit, never a moving branch.
- A module that needs five provider aliases to work is two modules.

## Layout and environments

- One state per environment per blast-radius unit, so a bad apply in dev cannot touch prod.
- Environment differences live in variable files or parameter files, not in copied code.
- Long-lived branches per environment drift apart.
  Prefer one code line with per-environment inputs.
- Name resources from a shared convention so an owner and an environment can be read from the name or the tags.

## State and locking

- Remote state in a backend that supports locking and versioning.
- Encrypt state at rest and limit who can read it.
  State often holds secret values in plain form.
- Separate the identity that plans from the identity that applies when the platform allows it.
- Never edit state by hand without a backup and a second person.
- Moving a resource between modules uses a declared move or an import, not destroy and recreate.
- Bicep has no state file.
  Deployments are tracked by the platform, so the equivalent risk is a deployment mode that deletes resources not in the template.
  Check which mode the pipeline uses.

## Plan and what-if in CI

- Every pull request runs `terraform plan` or `az deployment ... what-if` with read-only credentials.
- The output is posted to the pull request where a reviewer reads it.
- Apply runs only from the protected branch through a protected environment.
- The applied plan is the reviewed plan: save the plan file or re-run and fail on a different result.
- Fail the plan job on `fmt`, `validate` and a linter such as tflint or the Bicep linter.
- A plan that destroys or replaces a stateful resource needs a named human approval.

## Drift

- Run a scheduled plan against each environment and alert on a non-empty diff.
- Decide per resource whether drift is fixed by apply or the code is changed to match.
- Manual console changes in prod are incidents to record, not habits.
- Resources the team does not manage stay out of state or behind a data source.

## Secrets

- No secret values in code, variable files or state outputs that humans read.
- Reference a secret store by id.
  Let the workload fetch the value with its own identity.
- Mark sensitive variables and outputs, knowing that state may still contain them.
- Rotate by changing the store, not by editing code.
- Scan the repo and its history before the first push of a new module.

## Review checklist

- Provider and module versions pinned and a lock file committed.
- Backend with locking declared.
- Plan or what-if on pull requests.
- No `*` principals, no `0.0.0.0/0` ingress on admin ports and no public storage by default.
- Deletion protection or a lifecycle guard on stateful resources.
- Tags for owner, environment and cost centre.
- A rollback: the previous commit applied through the same pipeline, with data restores handled by [capacity-and-recovery.md](../reliability-and-observability/capacity-and-recovery.md).

## Azure note

Azure subscription layout, management groups, policy and landing zones belong to `pro-azure`.
This skill covers the module and pipeline hygiene around the Bicep or Terraform that lands in them.
