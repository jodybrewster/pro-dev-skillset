set -e
cat > Demo.Worker.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk.Worker">
  <PropertyGroup>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>
XML
cat > Program.cs <<'CS'
var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddDbContext<AppDbContext>();
builder.Services.AddHostedService<OrderSyncWorker>();
builder.Build().Run();
CS
cat > OrderSyncWorker.cs <<'CS'
public class OrderSyncWorker : BackgroundService
{
    private readonly AppDbContext _db;
    private readonly HttpClient _http = new HttpClient();

    public OrderSyncWorker(AppDbContext db) { _db = db; }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (true)
        {
            var pending = _db.Orders.Where(o => !o.Synced).ToList();
            foreach (var order in pending)
            {
                var body = _http.GetStringAsync("https://example.test/orders/" + order.Id).Result;
                order.Synced = true;
            }
            await _db.SaveChangesAsync();
            await Task.Delay(TimeSpan.FromSeconds(30));
        }
    }
}
CS
cat > AppDbContext.cs <<'CS'
using Microsoft.EntityFrameworkCore;

public class Order { public int Id { get; set; } public bool Synced { get; set; } }

public class AppDbContext : DbContext
{
    public DbSet<Order> Orders => Set<Order>();
}
CS
