# Managed identity and federation

Facts are as documented on 2026-12-28.
Verify supported services, limits on federated credentials and current guidance on Microsoft Learn.

## System-assigned or user-assigned

- System-assigned: tied to one resource, created and deleted with it.
  Use for a single resource with a single role set.
- User-assigned: a standalone resource that can attach to several resources.
  Use when the identity must exist before the resource (so roles can be assigned first), must survive a redeploy, is shared by a scale-out group or is the target of a federated credential.
- Cost of user-assigned: more lifecycle to manage.
  A shared one widens the blast radius.
  Keep one per workload per environment.

## Workload identity federation

Federation lets an external token issuer prove a workload's identity so it can exchange that token for an Entra token with no client secret.
Create the trust on a user-assigned managed identity or an app registration, naming the issuer, the subject and the audience.

- GitHub Actions: issuer is GitHub's OIDC provider.
  Scope the subject to repository plus environment or branch; avoid broad subjects.
  The workflow needs the permission to request an ID token and then logs in with client ID, tenant ID and subscription ID, which are not secrets.
- AKS: enable the OIDC issuer and workload identity on the cluster, annotate a Kubernetes service account with the client ID and federate that service account subject to the identity.
- Other platforms with an OIDC issuer follow the same trust pattern.
- A federated credential does not accept tokens issued by Entra itself as the external issuer.

## App registrations

Use one only when the caller is outside Azure with no federation option, when users sign in to your app or when the app exposes an API.
Prefer a certificate or federation over a client secret.
This skill never creates registrations or credentials; it names what to create and the person applies it.

## Code

Use the platform credential chain from the Azure SDK (`DefaultAzureCredential` or a specific credential) so the same code runs with a developer sign-in locally and a managed identity in Azure.
In production prefer a specific credential type over the broad chain so a stray environment variable does not change who you are.
Set the client ID when more than one user-assigned identity is attached.

## Humans

Conditional Access sets sign-in conditions.
Privileged Identity Management gives time-limited, approved elevation instead of standing roles.
Break-glass accounts exist, are monitored and are excluded from policies deliberately.
