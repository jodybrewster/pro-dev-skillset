using Azure.Messaging.ServiceBus;

namespace Larkspur.OrderApi;

public class OrderEventsConsumer
{
    private readonly ServiceBusProcessor _processor;
    private readonly IShippingClient _shipping;
    private readonly IOrderRepository _orders;

    public OrderEventsConsumer(ServiceBusClient client, IShippingClient shipping, IOrderRepository orders)
    {
        _processor = client.CreateProcessor("order-events", new ServiceBusProcessorOptions
        {
            // Processor settings for the order-events subscription.
            ReceiveMode = ServiceBusReceiveMode.PeekLock,
            AutoCompleteMessages = false,
            MaxConcurrentCalls = 8
        });
        _shipping = shipping;
        _orders = orders;
    }

    public Task StartAsync() { _processor.ProcessMessageAsync += HandleAsync; _processor.ProcessErrorAsync += args => { Console.Error.WriteLine(args.Exception); return Task.CompletedTask; }; return _processor.StartProcessingAsync(); }

    private async Task HandleAsync(ProcessMessageEventArgs args)
    {
        var evt = args.Message.Body.ToObjectFromJson<OrderPaid>();
        // Ship the paid order.
        await _shipping.CreateShipmentAsync(evt.OrderId, evt.TenantId, args.CancellationToken);
        await _orders.MarkShippedAsync(evt.OrderId, args.CancellationToken);
        await args.CompleteMessageAsync(args.Message, args.CancellationToken);
    }
}

public record OrderPaid(Guid OrderId, string TenantId, decimal Amount);
