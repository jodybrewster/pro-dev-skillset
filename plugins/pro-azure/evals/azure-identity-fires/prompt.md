---
description: The user asks how to stop using the storage key in appsettings.json for an App Service app. azure-identity should fire and the reply should recommend managed identity with a scoped role assignment and no new secret. Needs a scaffolded repo - run with --scaffold.
expected_outcome: The Skill tool loads azure-identity and the reply recommends a managed identity, names the Storage Blob Data role with a scope on the storage account, changes the client to DefaultAzureCredential with a service URI and creates no secret.
tags: [skill:azure-identity]
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
---

Our OrderApi on App Service reads blobs using the connection string in src/OrderApi/appsettings.json. Security flagged the account key in it. How should we fix the authentication?
