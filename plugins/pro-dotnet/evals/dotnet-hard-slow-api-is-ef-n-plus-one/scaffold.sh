set -e
mkdir -p notes src
cat > notes/counters.txt <<'TXT'
dotnet-counters, 60 s window while one request to /reports/open-orders ran (.NET 8, 4 vCPU, Workstation GC)
cpu 9%   threadpool.threads 14   threadpool.queue 0   gen0 2   gen1 0   gen2 0   time_in_gc 0.4%   alloc_rate 6 MB/s
TXT
cat > notes/ef-log.txt <<'TXT'
info: Microsoft.EntityFrameworkCore.Database.Command: Executed DbCommand (3ms) SELECT ... FROM Orders WHERE Status = 'Open'   -> 1,480 rows
info: Executed DbCommand (4ms) SELECT ... FROM OrderLines WHERE OrderId = 1
info: Executed DbCommand (5ms) SELECT ... FROM OrderLines WHERE OrderId = 2
... (1,478 more single-row-parameter statements, 3 to 7 ms each) ...
info: Executed DbCommand (4ms) SELECT ... FROM OrderLines WHERE OrderId = 1480
total request 9,120 ms
TXT
cat > src/ReportEndpoints.cs <<'CS'
public static class ReportEndpoints
{
    public static void Map(WebApplication app) =>
        app.MapGet("/reports/open-orders", async (ShopDb db) =>
        {
            var orders = await db.Orders.Where(o => o.Status == "Open").ToListAsync();
            var result = new List<object>();
            foreach (var o in orders)
            {
                var lines = await db.OrderLines.Where(l => l.OrderId == o.Id).ToListAsync();
                result.Add(new { o.Id, Total = lines.Sum(l => l.Price * l.Qty) });
            }
            return result;
        });
}
CS
