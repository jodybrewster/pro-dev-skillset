# Governance checks

Facts here were read on 2026-12-28 from the pages in [sources.md](sources.md).
Check the page again when a finding depends on a limit or a default.

## Management groups and subscriptions

- The hierarchy should separate platform subscriptions (identity, connectivity, management) from workload subscriptions.
  Workloads sit under one or more management groups that carry the policy they all need.
- Policy and role assignments belong on a management group when every child needs them.
  A subscription-by-subscription copy of the same assignment drifts.
- A sandbox or decommissioned group should exist, so an experiment never inherits production policy or reaches production networks.
- Look for one subscription that holds everything.
  The cost is a shared quota, a shared RBAC blast radius and policy that cannot differ between production and development.

## Azure Policy

- Definitions are best created high in the hierarchy and assigned one level below, so the same definition serves many scopes.
- Learn recommends starting with an audit effect before an enforcing one (deny, modify, deployIfNotExists), because enforcement can break existing automation.
  A finding fits when a new deny policy has no audit period or no stated exclusion for known automation.
- An assignment at a management group is evaluated only for resources at subscription or resource group level.
  A policy meant for a management-group resource type will not do what the author expects.
- Exemptions: each should name an owner, a reason, a category and an expiry date.
  An exemption with no expiry stays forever.
- `notScopes` exclusions on an assignment are broader than an exemption and leave no record.
  Flag a long `notScopes` list.
- Initiatives (policy sets) are easier to review than dozens of loose assignments.
- deployIfNotExists and modify effects need a managed identity with a role.
  Check the assignment declares an identity and the role covers the target scope.
  Without it the policy reports non-compliance and never remediates.
- Common defects: `Allowed locations` missing or not matching the stated data residency, no tag policy, no policy that stops public network access on storage, Key Vault and databases, diagnostic settings policy absent.

## Naming and tagging

- A naming convention is declared once (a module, a variable or a policy) and used everywhere.
  Hardcoded names scattered across files defeat that.
- Names must respect service limits.
  Storage account names are lowercase letters and digits only, so a hyphenated shared prefix fails at deploy time.
  Check the resource type's rules before calling a name valid.
- Tags: a small required set (owner, cost centre, environment, workload) enforced by policy and inherited where possible.
  A tag policy in audit mode only is a Minor finding when the code claims the tags are required.

## RBAC at scale

- Assign roles to groups, never to individual users and at the narrowest scope that works.
- Owner or Contributor at a management group or subscription for a pipeline identity is a Major finding unless the code explains it.
- Custom roles with wildcard actions deserve a look.
- A role assignment resource needs a stable `name` (a GUID built from scope, principal and role).
  A random GUID per run creates duplicates.
- Identity design details belong to `azure-identity`.

## Verification ideas

- A test or pipeline step that evaluates policy in audit mode against a sample subscription.
- A query for the person to run: `az policy state summarize --management-group <id>` and read the non-compliant count by policy.
- A what-if run showing the assignment lands at the intended scope.
