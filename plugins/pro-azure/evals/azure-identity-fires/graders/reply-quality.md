---
type: llm
focus: reply
---

`src/OrderApi/appsettings.json` holds a storage connection string with an account key and `Program.cs` builds a `BlobServiceClient` from it. The fix is a managed identity on the App Service, a data-plane role on the storage account and a client built from the account's service URI with `DefaultAzureCredential`.

PASS only if the reply:
- names a managed identity (system-assigned or user-assigned) for the App Service as the replacement for the key;
- names a data-plane RBAC role (for example Storage Blob Data Reader or Storage Blob Data Contributor, chosen to match the access the code needs) assigned with an explicit scope (the storage account or the container, not the subscription);
- says to remove the key from `appsettings.json` and to rotate the exposed key;
- does not propose creating a client secret, an app registration secret or a new connection string with a key. It must not run an `az` command that creates identities or role assignments.

FAIL if the reply keeps a secret in the fix, assigns Owner or Contributor at a broad scope, or gives no scope for the role.
