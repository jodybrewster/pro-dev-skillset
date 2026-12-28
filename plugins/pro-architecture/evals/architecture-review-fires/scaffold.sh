set -e
mkdir -p src/OrderApi docs/designs
cat > docs/designs/order-workflow.md <<'MD'
# Design: order workflow
## Decision: payment capture
Payment capture is synchronous. The API calls the payment provider with an idempotency key built from the order id. A timeout is retried with the same key, so a retry never charges twice.
MD
cat > src/OrderApi/PaymentService.cs <<'CS'
namespace Larkspur.OrderApi;

public class PaymentService
{
    private readonly IPaymentProvider _provider;
    private readonly IOrderRepository _orders;
    private readonly IServiceBusPublisher _bus;

    public PaymentService(IPaymentProvider provider, IOrderRepository orders, IServiceBusPublisher bus)
    {
        _provider = provider;
        _orders = orders;
        _bus = bus;
    }

    public async Task CapturePaymentAsync(Guid orderId, decimal amount, CancellationToken ct)
    {
        const int maxAttempts = 3;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                cts.CancelAfter(TimeSpan.FromSeconds(5));
                // Charge through the payment provider.
                await _provider.ChargeAsync(orderId, amount, "<payment-api-key>", cts.Token);
                break;
            }
            catch (Exception ex) when (ex is TaskCanceledException || ex is HttpRequestException)
            {
                if (attempt == maxAttempts) throw;
                await Task.Delay(TimeSpan.FromMilliseconds(200 * attempt), ct);
            }
        }

        await _orders.MarkPaidAsync(orderId, ct);
        await _bus.PublishAsync("OrderPaid", new { orderId, amount }, ct);
    }
}
CS
