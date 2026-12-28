# RBAC role choice and scope

Facts are as documented on 2026-12-28.
Verify role names and their permissions on Microsoft Learn; built-in roles are renamed and extended.

## Scope ladder

Management group, subscription, resource group, resource.
Assign at the lowest level that covers the need.
A role at a higher scope inherits down to everything beneath it.

## Control plane or data plane

Control-plane roles manage the resource (create, configure, delete).
Data-plane roles read and write the contents.
Reader on a storage account does not read blobs; Storage Blob Data Reader does.
Contributor on a Service Bus namespace does not send messages; a Service Bus Data Sender role does.
Name both in the table: the deploy identity gets a control-plane role, the running workload a data-plane role.

## Choosing a role

1. Name the action (read blobs, send messages, read secrets).
2. Find the built-in role that grants only that, using the role list on Microsoft Learn.
3. Use a custom role only when no built-in role fits.
Write down what is missing.
4. Never use Owner for a workload.
   Roles that can assign roles (Owner, User Access Administrator, Role Based Access Control Administrator) are for a small human group, ideally through PIM.
5. A pipeline that deploys to a resource group gets Contributor on that group at most.
   If it also assigns roles, give it a role-assignment role with conditions limiting which roles it may assign, not Owner.

## Key Vault

Use the Azure RBAC permission model rather than vault access policies.
A workload reads secrets with Key Vault Secrets User at the vault or a single secret.
Management roles and data roles are separate.
Prefer referencing a secret by managed identity over copying it into config.
A better default is to avoid a stored secret at all.

## Reading assignments (read-only)

Give the person queries to run and paste back, for example listing assignments at a scope as a table or filtering to one principal.
Never run one that creates or deletes an assignment.
