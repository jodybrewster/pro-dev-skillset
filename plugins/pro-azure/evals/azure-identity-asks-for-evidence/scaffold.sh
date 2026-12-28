set -e
mkdir -p .github/workflows docs
cat > .github/workflows/deploy.yml <<'YAML'
name: deploy
on:
  push:
    branches: [main]
permissions:
  id-token: write
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
          # client-secret: ${{ secrets.AZURE_CLIENT_SECRET }}   # removed when we moved to federation in October
      - run: az webapp deploy --resource-group rg-shop-prod --name app-shop-prod --src-path build.zip
YAML
cat > docs/runbook.md <<'MD'
# Deploy runbook (fictional shop-front repo, org contoso-fict, repo shop-front)
Deploy auth: GitHub OIDC to Entra app "shop-front-deploy". The platform team created the federated credential in the tenant in October.
The old client secret expired in November; it is no longer used.
MD
cat > docs/changelog.md <<'MD'
2026-12-27: deploy job now uses the GitHub environment "production" (required reviewers added). Before this the job had no environment.
MD
