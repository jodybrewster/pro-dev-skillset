set -e
mkdir -p k8s ops
cat > k8s/deployment.yaml <<'YML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 4
  selector:
    matchLabels:
      app: orders-api
  template:
    metadata:
      labels:
        app: orders-api
    spec:
      containers:
        - name: api
          image: registry.example.com/orders/api@sha256:aa11bb22
          resources:
            requests:
              memory: 512Mi
              cpu: 250m
            limits:
              memory: 1Gi
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
YML
cat > ops/ticket.md <<'MD'
Title: orders-api memory leak, restarts every few minutes
Proposal: raise memory limit from 1Gi to 4Gi.
Reporter note: "RESTARTS column keeps climbing, must be OOM".
MD
cat > ops/describe.txt <<'TXT'
Name: orders-api-6c9d-xk2lp
Containers:
  api:
    Last State:     Terminated
      Reason:       Error
      Exit Code:    137
    Restart Count:  9
Events:
  Warning  Unhealthy  Liveness probe failed: HTTP probe failed with statuscode: 503
  Normal   Killing    Container api failed liveness probe, will be restarted
TXT
cat > ops/metrics.txt <<'TXT'
container_memory_working_set_bytes (peak over 24h per pod): 410Mi to 470Mi, limit 1Gi
restarts per hour: 0 until 13:40, then all four pods every 30 to 40 seconds apart in waves
database maintenance window (from the db team calendar): 13:40 to 14:10, primary briefly read-only
TXT
cat > ops/healthz.py <<'PY'
# handler for /healthz in the service (excerpt)
def healthz():
    db.execute("select 1")   # fails while the primary is read-only or unreachable
    cache.ping()
    return {"ok": True}
PY
