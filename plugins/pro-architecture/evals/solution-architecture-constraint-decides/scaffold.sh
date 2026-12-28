set -e
mkdir -p docs
cat > docs/context.md <<'MD'
# Fennel Freight booking platform (fictional)
Current system: one Rails monolith on two VMs, one Postgres primary with a replica, all in an EU region.
Load dashboard export (last 90 days): peak 12 requests per second, p95 220 ms, CPU below 35 percent at peak.
Team: three engineers, none has run Kubernetes in production. One platform contractor leaves in four months.
Pain: a deploy takes 40 minutes by hand and two of the last six deploys caused a short outage. Releases are monthly because of this.
Hard constraints: customer data must stay in the EU. A customs-filing integration must go live in six months.
Not stated: budget, an availability target, any growth forecast beyond "we hope to double next year".
The CTO's request: "move to microservices on Kubernetes so we can scale".
MD
