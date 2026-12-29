# Azure Policy: rollout and diagnosis

Facts are as documented on 2026-12-28.
Verify effect behaviour and evaluation timing on current Microsoft pages before a finding depends on them.
[governance.md](governance.md) holds the review checks.
This file covers how to roll policy out safely and how to diagnose "the policy is not working".

## Rollout

1. State the control in plain words and the scope it must cover.
2. Write or pick the definition; test its condition against a sample of real resources.
3. Assign in audit mode (audit, auditIfNotExists) at the scope.
   Read the compliance results for known false positives and for resources that need an exemption.
4. Fix or exempt.
   An exemption has an owner, a category, a reason and an expiry.
5. Move to an enforcing effect (deny for create and update, modify, deployIfNotExists) in stages: a sandbox or a non-production scope first.
6. For deployIfNotExists and modify, grant the assignment's managed identity the roles the definition lists and run a remediation task for existing resources.
7. Add the assignment to code review and the pipeline.
   Keep definitions in a repository and deploy them through the pipeline.

## What each effect does and does not do

- A deny effect blocks a create or update that does not meet the condition.
  Existing resources that already do not meet it are marked non-compliant and keep running; a deny never repairs them.
- An audit effect only records.
- A modify or deployIfNotExists effect acts on new and updated resources and on existing ones only through a remediation task.
- A deployIfNotExists or modify assignment without a managed identity holding the needed roles reports non-compliance and never remediates.
- Policy evaluates resource state whoever changed it; it is not a permissions system.
  A person with permission to create a resource is still stopped by a deny.

## Diagnosing "policy is not working"

Gather first: the assignment (scope, enforcement mode, parameters, exclusions), the definition (mode, condition, effect), the resource's actual properties and the time of the change and the last compliance evaluation.
Then walk the ladder in order and stop at the first fault.

1. Is the assignment at a scope that contains the resource?
   Check management group, subscription and resource group and the exclusions (`notScopes`) on the assignment.
   Check the assignment's `resourceSelectors` too: they narrow evaluation by resource location or type, so a resource outside them is never evaluated.
2. Is enforcement on?
   An assignment with the enforcement mode set to do-not-enforce evaluates and reports and does not block or remediate.
3. Is the effect the one the author thinks it is?
   Effect can be a parameter with a default of audit.
   Read the parameter value in the assignment, not only the default in the definition.
   Check the assignment's `overrides` property as well: it can change the effect of a definition or of single policies in an initiative.
4. Does the definition's mode cover the resource type?
   The `indexed` mode skips resources that do not support tags and location; use the `all` mode where the control needs them.
5. Does the condition test the property the resource really has?
   Check the alias and the value shapes: a property absent from the resource is not equal to a stated default.
   Compare against the resource's JSON.
6. Is the resource old?
   A deny never touches resources that existed before the assignment unless they are updated.
7. Is the resource exempt?
   List exemptions on the scope and check expiry.
8. Is the compliance view stale?
   New assignments and changes take time to appear and a standard evaluation cycle is periodic; check the timing on the current page and ask for the timestamp of the last evaluation before concluding.
9. Is something else overriding it?
   Assignments have no priority: every assignment that applies is evaluated and any deny applies.
   Look for a conflicting definition, an exemption or an override on the assignment instead.

Red herrings to avoid:

- A definition that looks odd or has an older copy beside it: check which one the assignment points to before judging the condition.
- A recent portal change: confirm it touched the same resource and property.
- The team's belief that the definition is wrong: test the condition on a known resource first.

## Policy for Kubernetes and other resource provider modes

These use a different evaluation path and add-ons on the cluster.
Check the add-on is installed and healthy before judging the policy.

## Verification

- A read-only query for the person to run: compliance state by policy and scope, the assignment's enforcement mode and exemptions.
- A test: create a resource that violates the condition in a sandbox and see the request denied (the person runs it).
- For remediation: the task's result and the changed property on a sample resource.

## Output

The ladder step where the fault sits with evidence, the other steps you could not check and why, the fix and the verification.
If the evidence cannot separate two steps, say so and ask for the specific output that would.
