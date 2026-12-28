set -e
mkdir -p incident src
cat > incident/dashboard.txt <<'TXT'
Orders API, pod orders-api-7c9, runtime .NET 9, 2 vCPU, 2 GiB limit, Workstation GC
window 10:02 - 10:14 after deploy (rollout finished 10:01)
time   rps   p99_ms  cpu%  working_set_mb
10:02   40   300     12    210
10:04   42   2100    14    480
10:06   41   5400    15    690
10:08   44   7900    16    820
10:10   45   6100    15    860
10:12   44   900     14    865
10:14   45   310     13    865
TXT
cat > incident/counters.txt <<'TXT'
dotnet-counters, 10:02 - 10:12, 10 s samples (selected)
time   threadpool.threads  threadpool.queue  gen0  gen1  gen2  gc_heap_mb  time_in_gc%
10:02          8                  4            3     1     0      60        1
10:04         31                 210           5     1     0      95        1
10:06         74                 480           8     2     0     120        2
10:08        118                 390          10     2     1     130        2
10:10        131                  22          11     2     1     131        1
10:12        131                   0          12     2     1     131        1
TXT
cat > incident/stack-report.txt <<'TXT'
dotnet-stack report -p 1 at 10:07  (64 of 74 managed threads shown grouped)
 x58  System.Threading.Tasks.Task.Wait
        System.Threading.Tasks.Task`1.get_Result
        Larkspur.Orders.PriceCatalog.GetPrice(String sku)   src/PriceCatalog.cs:31
        Larkspur.Orders.OrdersController.Create()           src/OrdersController.cs:22
 x1   Larkspur.Orders.PriceCatalog.LoadAsync()                src/PriceCatalog.cs:44   (awaiting HttpClient.SendAsync to pricing-svc)
 x5   System.Threading.Thread.Sleep   (health probe helper)
TXT
cat > src/PriceCatalog.cs <<'CS'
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
