// Attachment storage for the Azure deployment: private, for contrast.
param location string = resourceGroup().location

resource attachments 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'lumenattachments'
  location: location
  sku: { name: 'Standard_GRS' }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }
}
