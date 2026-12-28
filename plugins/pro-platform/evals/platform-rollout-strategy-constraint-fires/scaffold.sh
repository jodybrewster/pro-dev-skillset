set -e
mkdir -p docs k8s
cat > docs/rollout-constraints.md <<'MD'
# ledger-api rollout constraints (fictional)

- Traffic: roughly 300 requests per hour overall, mostly in office hours.
- Three replicas today, no service mesh, ingress is a plain load balancer with no weighted routing.
- One shared Postgres database for old and new versions.
- v3 renames column `amount` to `amount_minor` and changes the unit from major to minor currency units.
- Error budget and SLO: not defined.
- A background job writes to the same table every 10 minutes using the old column name.
MD
cat > k8s/deployment.yaml <<'YML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ledger-api
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 1
  selector:
    matchLabels:
      app: ledger-api
  template:
    metadata:
      labels:
        app: ledger-api
    spec:
      containers:
        - name: api
          image: registry.example.com/ledger/api:3.0.0
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
YML
