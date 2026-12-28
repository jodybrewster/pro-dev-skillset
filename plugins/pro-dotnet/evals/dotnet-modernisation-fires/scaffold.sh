set -e
cat > Legacy.Web.csproj <<'XML'
<Project ToolsVersion="15.0" xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
  <PropertyGroup>
    <TargetFrameworkVersion>v4.8</TargetFrameworkVersion>
    <OutputType>Library</OutputType>
  </PropertyGroup>
  <ItemGroup>
    <Reference Include="System.Web" />
    <Reference Include="System.ServiceModel" />
    <Reference Include="Newtonsoft.Json, Version=12.0.0.0, Culture=neutral, PublicKeyToken=30ad4fe6b2a6aeed" />
  </ItemGroup>
  <ItemGroup>
    <Compile Include="Global.asax.cs" />
    <Compile Include="OrderService.cs" />
  </ItemGroup>
</Project>
XML
cat > packages.config <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<packages>
  <package id="Newtonsoft.Json" version="12.0.3" targetFramework="net48" />
</packages>
XML
cat > web.config <<'XML'
<?xml version="1.0"?>
<configuration>
  <system.web><compilation targetFramework="4.8" /></system.web>
  <system.serviceModel>
    <services><service name="Legacy.Web.OrderService" /></services>
  </system.serviceModel>
</configuration>
XML
cat > Global.asax.cs <<'CS'
using System.Web;

namespace Legacy.Web
{
    public class Global : HttpApplication
    {
        public static string CurrentUser => HttpContext.Current.User.Identity.Name;
        protected void Application_Start() { }
    }
}
CS
cat > OrderService.cs <<'CS'
using System.ServiceModel;

namespace Legacy.Web
{
    [ServiceContract]
    public interface IOrderService
    {
        [OperationContract] string GetOrder(int id);
    }

    public class OrderService : IOrderService
    {
        public string GetOrder(int id) { return "order " + id; }
    }
}
CS
