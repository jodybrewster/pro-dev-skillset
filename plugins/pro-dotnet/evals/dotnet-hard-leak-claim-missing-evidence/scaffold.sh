set -e
mkdir -p notes src
cat > notes/ticket.txt <<'TXT'
Service: invoice-renderer (ASP.NET Core, container, 2 CPUs, limit 1 GiB). Restarts about every 20 hours, last status OOMKilled.
Graph (container working set): 300 MB after start, 1 GiB at the kill, steady ramp.
Traffic: weekday PDF rendering, about 5 requests per second. Some invoices are large (200 pages).
We upgraded from .NET 6 to .NET 8 two months ago. The leak started before or after that: nobody remembers.
No GC counters, no APM memory breakdown and no dump exist.
TXT
cat > src/Renderer.cs <<'CS'
public class Renderer
{
    private static readonly Dictionary<string, byte[]> _templates = new();
    public byte[] Render(Invoice inv)
    {
        var tpl = _templates.TryGetValue(inv.TemplateId, out var t) ? t : _templates[inv.TemplateId] = File.ReadAllBytes(inv.TemplatePath);
        using var ms = new MemoryStream();
        PdfWriter.Write(ms, tpl, inv);
        return ms.ToArray();
    }
}
CS
cat > src/Dockerfile <<'TXT'
FROM mcr.microsoft.com/dotnet/aspnet:8.0
ENV DOTNET_gcServer=1
COPY . /app
ENTRYPOINT ["dotnet", "/app/InvoiceRenderer.dll"]
TXT
