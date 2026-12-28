set -e
mkdir -p estate/repos/wholesale-crm estate/repos/retail-accounts estate/repos/services-clients
cat > estate/inventory.yaml <<'YAML'
# Larkspur Supply systems inventory (fictional). Costs: estimate, unverified.
systems:
  - id: wholesale-crm
    business_unit: Wholesale
    owner: Wholesale operations lead
    runtime: ASP.NET Core 8 on Azure App Service
    data_held: [customer master, contacts, credit terms]
    annual_cost_usd: 180000   # estimate, unverified
  - id: retail-accounts
    business_unit: Retail Partners
    owner: Retail partnerships lead
    runtime: Java 8 on a self-managed VM
    data_held: [customer master, partner tiers, rebates]
    annual_cost_usd: 95000    # estimate, unverified
  - id: services-clients
    business_unit: Field Services
    owner: null
    runtime: Node 20 on Azure Functions
    data_held: [customer master, service contracts, site addresses]
    annual_cost_usd: 60000    # estimate, unverified
  - id: billing-ledger
    business_unit: Retail Partners
    owner: Retail finance systems
    runtime: unknown
    data_held: [invoices, payments]
    annual_cost_usd: null
    repo: out-of-scope        # repository not available to this review
YAML
cat > estate/repos/wholesale-crm/README.md <<'MD'
# Wholesale CRM
ASP.NET Core service holding the Wholesale customer master. Customer ids are numeric.
MD
cat > estate/repos/retail-accounts/README.md <<'MD'
# Retail accounts
Java 8 application on one self-managed VM with its own customer master keyed by partner code. Nightly CSV export to finance.
MD
cat > estate/repos/services-clients/README.md <<'MD'
# Services clients
Node 20 Azure Functions app with a customer master keyed by GUID. No owner on record. Last commit eight months ago.
MD
