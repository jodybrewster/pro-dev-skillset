# Review checklist for an existing setup

Facts are as documented on 2026-12-28.
Read-only: gather evidence from files and from output the person pastes.

## Secrets in config

- [ ] No client secrets, connection strings with keys, SAS tokens or storage account keys in repo files, pipeline variables or app settings.
- [ ] No service principal JSON stored in a pipeline.
- [ ] Anything found is listed with its path; rotation is the person's task and the secret is not repeated in the report.

## Privilege

- [ ] No Owner at subscription scope for a workload or pipeline.
- [ ] No Contributor at subscription scope where a resource group would do.
- [ ] Role-assigning roles held by few people, with PIM where available.
- [ ] Data access uses data-plane roles, not account keys.
- [ ] Custom roles each have a reason that no built-in role fits.

## Identity hygiene

- [ ] One identity per workload per environment; none shared across production and non-production.
- [ ] Federated credential subjects are as narrow as the workflow needs.
- [ ] Orphaned role assignments (principal deleted) are listed for cleanup.
- [ ] App registrations that still hold secrets or certificates have an owner and an expiry.

## Humans

- [ ] Conditional Access covers admins and sign-in from untrusted conditions.
- [ ] Standing admin roles replaced by eligible assignments where PIM exists.
- [ ] Break-glass accounts documented and monitored.

## Multi-tenant

- [ ] Tenant ID taken from the validated token, never from a request body.
- [ ] Consent and admin-consent flows documented.
- [ ] Per-tenant isolation chosen for a stated reason.

## Result

A table of findings: item, evidence path or pasted output, risk, fix, owner.
Send attack-path analysis to `security-architect`.
