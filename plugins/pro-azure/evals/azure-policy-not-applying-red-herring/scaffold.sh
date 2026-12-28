set -e
mkdir -p infra/policy docs
cat > infra/policy/deny-public-storage.json <<'JSON'
{
  "properties": {
    "displayName": "Storage accounts must disable public network access",
    "mode": "Indexed",
    "parameters": {
      "effect": { "type": "String", "allowedValues": ["Audit", "Deny", "Disabled"], "defaultValue": "Audit" }
    },
    "policyRule": {
      "if": {
        "allOf": [
          { "field": "type", "equals": "Microsoft.Storage/storageAccounts" },
          { "field": "Microsoft.Storage/storageAccounts/publicNetworkAccess", "notEquals": "Disabled" }
        ]
      },
      "then": { "effect": "[parameters('effect')]" }
    }
  }
}
JSON
cat > infra/policy/deny-public-storage.old.json <<'JSON'
{ "_comment": "first draft, kept for reference, not deployed",
  "properties": { "displayName": "storage public off (draft)", "mode": "All",
    "policyRule": { "if": { "field": "type", "equals": "Microsoft.Storage/storageAccounts" }, "then": { "effect": "audit" } } } }
JSON
cat > infra/policy/assignments.bicep <<'BICEP'
targetScope = 'subscription'

param definitionId string = '/subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Authorization/policyDefinitions/deny-public-storage'

resource assignDenyPublicStorage 'Microsoft.Authorization/policyAssignments@2024-04-01' = {
  name: 'deny-public-storage'
  properties: {
    displayName: 'Deny public storage accounts'
    policyDefinitionId: definitionId
    enforcementMode: 'DoNotEnforce'
    notScopes: [
      '/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-legacy-data'
    ]
    parameters: {
      effect: { value: 'Deny' }
    }
  }
}
BICEP
cat > docs/policy-rollout.md <<'MD'
# Policy rollout notes
2026-11-20: assigned the storage policy in do-not-enforce mode while we looked for false positives. No review date was set.
rg-legacy-data is excluded until the data team migrates its accounts.
MD
