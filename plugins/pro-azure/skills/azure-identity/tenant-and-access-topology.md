# Tenant and access topology

Facts are as documented on 2026-12-28.
Entra product names and plans change; verify on current Microsoft pages before relying on a name or a licence requirement.
[managed-identity.md](managed-identity.md) and [rbac-scoping.md](rbac-scoping.md) cover workload identity and role scoping.
This file covers the structure around them: tenants, people, privileged access and customer identity.

## One tenant or several

Default to one tenant for an organisation.
A second tenant is justified by a stated reason: a legal or merger boundary, a hard separation for a regulated business, a customer-facing identity system kept apart from the workforce directory or a test tenant for identity changes.
Every extra tenant doubles identity operations (policy, break-glass accounts, monitoring) and complicates subscription transfers.
Ask for the reason; if none can be stated, recommend one tenant.

## Workforce access

- Humans use groups, assigned roles through groups and sign in with a strong method as the person's identity team defines.
  Conditional Access design (who, which app, which condition, which control) belongs to the identity owner; review the policy list in code or export if it is provided and do not guess tenant state.
- Privileged roles are eligible and time-bound, activated with a reason, instead of permanent.
  Privileged Identity Management is the Entra feature for this; check the licence requirement on the current page.
- Emergency access (break-glass): at least two cloud-only accounts, excluded from the conditional policies that could lock them out, monitored with an alert on any sign-in, credentials held offline by separate people and tested on a schedule.
  Microsoft's guidance is the source for the details; read it before recommending specifics.
- Access reviews for groups and roles with an owner who is not the grantee.
- Guests: invite through a defined process, set an expiry or review and limit what guests can see by default.

## Workload identity

Per [managed-identity.md](managed-identity.md): managed identity first, workload identity federation for pipelines and clusters, no stored secrets.
Topology questions on top:

- One identity per workload per environment; a shared identity across environments widens the blast radius.
- Subscription-level role grants to a pipeline identity need a stated reason; prefer resource group scope and a separate identity for the platform pipeline.
- Federated credentials bind to a specific claim set (issuer, subject, audience).
  A mismatch between the subject the pipeline sends (a branch, an environment or a pull request) and the subject configured is a common failure; the configured value lives in the tenant, not in the repository, so ask for it.

## Customer identity (B2B and B2C style needs)

- Partners who sign in with their own organisation's account: external collaboration with guest accounts or a multitenant application that accepts other tenants; the application must validate the tenant of the token and the user's authorisation inside its own data model.
- Consumers who sign up: a customer identity product separate from the workforce tenant.
  Microsoft's current customer identity offering and the status of older products have changed; read the current product page before recommending one.
- Never trust a tenant id or role from the request body; take it from the validated token.
  Deeper analysis goes to `security-architect`.

## Cross-tenant and cross-subscription access

- Moving a subscription between tenants removes role assignments and managed identities in the subscription; check the current page for the full list and plan the re-grant.
- Cross-tenant access needs an explicit trust or a multitenant app registration.
  List each one and its owner.

## Diagnostics

For a sign-in or authorisation failure, collect before concluding: the exact error code and text, the identity that made the call (user, service principal or managed identity and its object id), the target resource and scope, the claims in the token the service saw and the timestamp.
A role assignment that exists in code but not in the tenant is the tenant's unknown.
A recent role assignment can take time to take effect; check the current page for the delay before treating it as a fault.

## Failure modes

- Permanent Owner for people who need it twice a year.
- Break-glass accounts that are never tested or that Conditional Access can block.
- A pipeline identity with subscription Owner.
- Guest accounts that never expire.
- A multitenant app that treats the tenant id from the payload as the tenant.
- Advising a client secret as a workaround for a federation mismatch.

## Output

The tenant decision with the stated reason, the access model (who gets what through which group and how time-bound), the break-glass plan, workload identity layout per environment, open questions about tenant state and the read-only queries the person can run to check it.
