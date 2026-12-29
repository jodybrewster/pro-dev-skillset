set -e
mkdir -p incident src
cat > incident/dashboard.txt <<'TXT'
Orders API, pod orders-api-7c9, runtime .NET 9, 2 vCPU, 2 GiB limit, Workstation GC
window 10:02 - 10:07 after deploy (rollout finished 10:01)
time   rps   p99_ms  cpu%  working_set_mb
10:02   40   300     12    210
10:03   42   6800    14    330
10:04   41   9400    15    430
10:05   44   1200    16    440
10:06   45   320     15    440
10:07   44   310     14    440
TXT
cat > incident/counters.txt <<'TXT'
dotnet-counters, 10:02:00 - 10:04:30, 10 s samples (selected)
time       threadpool.threads  threadpool.queue  gen0  gen1  gen2  gc_heap_mb  time_in_gc%
10:02:00          8                    4            3     1     0      60        1
10:02:30         50                  260            5     1     0      95        1
10:03:00         92                  420            8     2     0     120        2
10:03:30        130                  300           10     2     1     130        2
10:04:00        146                   20           11     2     1     131        1
10:04:30        146                    0           12     2     1     131        1
TXT
cat > incident/stack-report.txt <<'TXT'
dotnet-stack report -p 1 at 10:03:00  (all 92 pool threads, grouped; framework frames below the wait abbreviated)
 x88  System.Threading.Tasks.Task.Wait
        Larkspur.Orders.PriceCatalog.GetPrice(String sku)    src/PriceCatalog.cs:15
        Larkspur.Orders.OrdersController.<Create>b__0(OrderLine l)    src/OrdersController.cs:12
        System.Linq.Enumerable.Sum
        Larkspur.Orders.OrdersController.Create(OrderRequest r)    src/OrdersController.cs:12
 x4   System.Threading.Thread.Sleep   (health probe helper)
TXT
cat > incident/dumpasync.txt <<'TXT'
dotnet-dump analyze, dumpasync at 10:03:00 (no thread runs LoadAsync: it is suspended at its await)
Larkspur.Orders.PriceCatalog+<LoadAsync>d__4   state: awaiting System.Net.Http.HttpClient.GetStringAsync   src/PriceCatalog.cs:22
TXT
cat > src/PriceCatalog.cs <<'CS'
namespace Larkspur.Orders;

public class PriceCatalog
{
    private readonly HttpClient _http;
    private Dictionary<string, decimal>? _prices;
    private Task? _loading;
    public PriceCatalog(HttpClient http) { _http = http; }

    public decimal GetPrice(string sku)
    {
        if (_prices is null)
        {
            _loading ??= LoadAsync();
            _loading.Wait();
        }
        return _prices![sku];
    }

    private async Task LoadAsync()
    {
        var json = await _http.GetStringAsync("http://pricing-svc/prices"); // 8-10 s on a cold pricing-svc
        _prices = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, decimal>>(json)!;
    }
}
CS
cat > src/OrdersController.cs <<'CS'
namespace Larkspur.Orders;

[ApiController, Route("orders")]
public class OrdersController : ControllerBase
{
    private readonly PriceCatalog _prices;
    public OrdersController(PriceCatalog prices) { _prices = prices; }

    [HttpPost]
    public IActionResult Create(OrderRequest r)
    {
        var total = r.Lines.Sum(l => _prices.GetPrice(l.Sku) * l.Qty);
        return Ok(new { total });
    }
}
CS
