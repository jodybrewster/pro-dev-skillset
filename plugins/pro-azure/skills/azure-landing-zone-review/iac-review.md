# Infrastructure as code checks

Checks apply to Bicep and Terraform alike.
Name the tool in each finding so the remediation fits.

## Structure

- Modules with typed inputs and a small output surface.
  A module that takes thirty parameters and passes them straight through is a wrapper with no value.
- One place for environment differences (a parameters file or a variable file per environment), never a copy of the whole template per environment.
- Resource names and locations come from parameters.
  A hardcoded subscription id, tenant id or region is a Minor finding at least.
- Pin versions: Terraform provider constraints in `required_providers` and a committed `.terraform.lock.hcl`, Bicep module references to a version or a digest and not a floating tag.
- Bicep: API versions on resources should be recent enough to expose the properties the code sets.
  A property the template sets that the pinned API version does not know is ignored or rejected.

## State and deployment history

- Terraform state lives in a remote backend (an Azure Storage container) with locking, private access, soft delete and versioning.
  Local state in the repository is a Blocker when the repository is shared.
- State holds secrets in plain text.
  Look for who can read the state container.
- One state per blast radius.
  A single state file for every environment makes a plan slow and a mistake large.
- Bicep has no state file.
  Deployment history at the scope is the record, so check the deployment mode.
  Complete mode deletes resources not in the template and should be rare and deliberate.

## Pipeline

- A preview step runs on every pull request: `terraform plan` or `az deployment ... what-if`.
  The output is posted for review and the apply or deployment uses the reviewed plan file or the same commit.
- Apply runs only from the protected branch, behind an approval for production.
- The pipeline authenticates with workload identity federation, not a stored client secret.
  Details belong to `azure-identity`.
- Static checks: `bicep build` and a linter, `terraform validate` and `terraform fmt -check`, a scanner for misconfiguration.
  A finding is a pipeline with none.
- Deployment stacks (Bicep) or `prevent_destroy` lifecycle rules (Terraform) guard stateful resources such as databases and Key Vault.

## Drift

- A scheduled plan or what-if run that alerts on a difference catches portal edits.
- Resources edited by hand and then ignored with `ignore_changes` need a comment saying why.
- Look for `lifecycle { ignore_changes = all }` or broad ignores that hide drift.

## Secrets in code

- No keys, connection strings with keys or passwords in templates, parameter files or variable files.
- Secure parameters (`@secure()` in Bicep, `sensitive = true` in Terraform) for anything that must be passed.
- Key Vault references for app settings.
  Outputs must not print secrets.

## Bicep or Terraform

- Pick by team skill and scope.
  Bicep is Azure-only, has no state to manage and covers new Azure features on day one.
  Terraform spans clouds and other providers, has a plan model that many teams already use and needs state handled with care.
- Mixing both in one landing zone is a finding only when two tools own the same resource.
- The azurerm provider sometimes lags a new Azure feature.
  The `azapi` provider fills the gap, so check that its use is intentional.

## Verification ideas

- A pipeline run on a branch that introduces a deliberate error and fails at validate.
- A what-if or plan on the unchanged main branch that reports no changes.
