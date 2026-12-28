set -e
mkdir -p src/OrderApi
cat > src/OrderApi/appsettings.json <<'JSON'
{
  "Logging": { "LogLevel": { "Default": "Information" } },
  "ConnectionStrings": {
    "Storage": "DefaultEndpointsProtocol=https;AccountName=storordersprod001;AccountKey=<storage-account-key>;EndpointSuffix=core.windows.net"
  },
  "Orders": {
    "ContainerName": "order-documents"
  }
}
JSON
cat > src/OrderApi/Program.cs <<'CS'
using Azure.Storage.Blobs;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("Storage");
builder.Services.AddSingleton(new BlobServiceClient(connection));
var app = builder.Build();
app.Run();
CS
cat > README.md <<'MD'
# OrderApi
Runs on Azure App Service. Stores order documents in blob storage.
MD
