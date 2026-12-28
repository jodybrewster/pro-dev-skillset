namespace Larkspur.OrderApi;

// Pricing rules for catalog lines.
public static class PricingRules
{
    public static decimal LineTotal(decimal unitPrice, int quantity, decimal tenantDiscount)
    {
        if (quantity <= 0) throw new ArgumentOutOfRangeException(nameof(quantity));
        if (tenantDiscount < 0m || tenantDiscount > 0.5m) throw new ArgumentOutOfRangeException(nameof(tenantDiscount));
        var gross = unitPrice * quantity;
        return Math.Round(gross * (1m - tenantDiscount), 2, MidpointRounding.ToEven);
    }

    public static decimal OrderTotal(IEnumerable<(decimal UnitPrice, int Quantity)> lines, decimal tenantDiscount)
        => lines.Sum(l => LineTotal(l.UnitPrice, l.Quantity, tenantDiscount));
}
