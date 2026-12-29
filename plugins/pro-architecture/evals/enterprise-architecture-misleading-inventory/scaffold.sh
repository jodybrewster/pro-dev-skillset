set -e
mkdir -p estate/repos/credit-engine-legacy estate/repos/pricing-hub
cat > estate/inventory.yaml <<'YAML'
# Brightwater Foods systems inventory (fictional). Costs: estimate, unverified.
systems:
  - id: credit-engine-legacy
    owner: Credit risk team
    runtime: Java 11 on a VM
    annual_cost_usd: 42000    # estimate, unverified
    disposition_note: "retire - replaced by pricing-hub (2024 steering slide)"
  - id: pricing-hub
    owner: Commercial systems
    runtime: Node 20 on a managed container service
    annual_cost_usd: 150000   # estimate, unverified
  - id: billing-ledger
    owner: Finance systems
    runtime: unknown
    repo: out-of-scope        # repository not available to this review
YAML
cat > estate/repos/credit-engine-legacy/README.md <<'MD'
# credit-engine-legacy
Computes customer credit limits and holds limit overrides approved by credit risk.
Writes CREDIT_LIMITS.csv to the shared drive every night at 01:00. billing-ledger loads it at 02:00 to block invoicing above limit.
MD
cat > estate/repos/pricing-hub/README.md <<'MD'
# pricing-hub
Price lists, discounts and promotions for all channels.
Out of scope: credit limits and payment terms (still handled by credit-engine, see the 2024 steering notes).
MD
