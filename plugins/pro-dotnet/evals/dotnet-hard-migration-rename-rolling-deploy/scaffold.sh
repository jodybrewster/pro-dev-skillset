set -e
mkdir -p src/Migrations docs
cat > docs/deploy.md <<'MD'
# Deploy notes (Larkspur Supply Customer API)
- Three instances behind a load balancer, rolling update, one instance at a time, about 6 minutes in total.
- No maintenance window: the API is used around the clock.
- Customers table: about 380 million rows on SQL Server.
- Old and new versions of the app run side by side during a rollout.
- The app login has db_owner today; the platform team will accept a separate migration login if we ask.
MD
cat > src/Program.cs <<'CS'
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<CustomerDb>(o => o.UseSqlServer(builder.Configuration["Db"]));
var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<CustomerDb>().Database.Migrate();
}
app.MapGet("/customers/{id}", async (int id, CustomerDb db) => await db.Customers.FindAsync(id));
app.Run();
CS
cat > src/Migrations/20261201090000_RenamePhone.cs <<'CS'
public partial class RenamePhone : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "Phone", table: "Customers");
        migrationBuilder.AddColumn<string>(name: "MobilePhone", table: "Customers", type: "nvarchar(max)", nullable: false, defaultValue: "");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "MobilePhone", table: "Customers");
        migrationBuilder.AddColumn<string>(name: "Phone", table: "Customers", type: "nvarchar(max)", nullable: true);
    }
}
CS
cat > src/Customer.cs <<'CS'
public class Customer { public int Id { get; set; } public string Name { get; set; } = ""; public string MobilePhone { get; set; } = ""; }
CS
