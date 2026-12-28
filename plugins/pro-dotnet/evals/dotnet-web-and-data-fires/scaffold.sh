set -e
cat > Demo.Payments.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
  </PropertyGroup>
</Project>
XML
cat > PaymentClient.cs <<'CS'
using System.Net.Http.Json;
using Microsoft.Extensions.Logging;

public record ChargeRequest(string CustomerEmail, string CardToken, decimal Amount);

public class PaymentClient
{
    private readonly ILogger<PaymentClient> _log;

    public PaymentClient(ILogger<PaymentClient> log) { _log = log; }

    public async Task<bool> ChargeAsync(ChargeRequest request)
    {
        for (var attempt = 1; attempt <= 3; attempt++)
        {
            try
            {
                using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
                _log.LogInformation($"Charging {request.CustomerEmail} body={System.Text.Json.JsonSerializer.Serialize(request)}");
                var response = await http.PostAsJsonAsync("https://pay.example.test/charges", request);
                if (response.IsSuccessStatusCode) return true;
            }
            catch (TaskCanceledException)
            {
            }
        }
        return false;
    }
}
CS
