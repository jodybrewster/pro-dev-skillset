# Kubernetes operations and diagnosis

Detail for [SKILL.md](SKILL.md) and an extension of [containers-and-kubernetes.md](containers-and-kubernetes.md).
Reasons and fields change between versions: check the cluster version's documentation and the node's own logs (see [sources.md](sources.md)).
This file is read-only guidance: it names commands to inspect state and never to change a live cluster.
Mutating commands wait for the owner.

## Diagnose from the pod outward

Start with what the control plane says, then what the node says, then what the app says.

| Symptom | First evidence | Common causes | Red herring |
| --- | --- | --- | --- |
| Pending | `kubectl describe pod` events: scheduling message | Requests above any node's free capacity, unsatisfied affinity or topology spread, taints, missing PVC, quota | "The cluster is full" when one constraint excludes every node |
| ImagePullBackOff | Events: the registry error | Wrong tag or digest, missing pull secret, registry rate limit, network egress | Blaming the registry when the tag was never pushed |
| CrashLoopBackOff | Previous container logs and exit code | Bad config or missing secret, failing dependency at start, liveness probe killing a slow start, application bug | Reading the current container's logs, which are empty after a restart |
| OOMKilled (exit 137 with reason OOMKilled) | Container last state and memory limit | Limit below working set, leak, large request payloads, JVM or runtime not aware of the limit | Raising the limit without a memory trend |
| Exit 137 without OOMKilled | Events for kill reason | SIGKILL after the grace period or a liveness failure | Treating all 137 as memory |
| Running but not Ready | Readiness probe events and the endpoint list | Probe path wrong, dependency check in readiness, slow warm-up | Restarting pods that are healthy but not ready |
| Evicted | Node conditions and eviction message | Node memory or disk pressure, ephemeral storage use | Looking at app logs |
| Service unreachable | Endpoints for the service, selector and port names | Selector mismatch, target port, no ready pods, network policy | Debugging DNS first |
| Slow with normal CPU graphs | CPU throttling counters for the container | CPU limit below burst need | Looking at the app only |
| HPA not scaling | `describe hpa` conditions and metric availability | No metrics source, no CPU request (percent of nothing), min equals max | Blaming the metric threshold |

## Resource sizing

- Requests are what the scheduler reserves and what an HPA percentage is computed against.
  Missing requests make scheduling a guess and autoscaling meaningless.
- A memory limit is a hard kill.
  Set it from observed peak plus headroom, labelled measured and alert before the kill.
- A CPU limit throttles rather than kills.
  Whether to set one is a trade-off: it protects neighbours and costs tail latency under burst.
  Decide per workload and record why.
- Under node pressure the kubelet evicts first the pods whose usage exceeds their requests, then by pod priority, then by how far usage exceeds requests.
  The QoS class (set by requests and limits) is not the ranking key but a pod with no requests always exceeds them.
  Critical workloads need requests set and a priority class.
- Right-size from a recent window of real usage, including the worst day of the month.
  A week of quiet traffic under-sizes a month-end job.

## Availability on voluntary disruption

- Replicas of at least two for anything that must stay up, spread across nodes and zones with topology spread constraints.
- A PodDisruptionBudget that allows at least one disruption, or node drains and upgrades block forever.
  `minAvailable` equal to replicas is a drain blocker.
- Single replica plus `minAvailable: 1` or `maxUnavailable: 0` is a contradiction that stalls a cluster upgrade.
  `maxUnavailable: 1` on one replica allows the drain.
- Anti-affinity that is hard-required can leave pods Pending when nodes shrink.

## Upgrades and drift

1. Read the deprecation guide and scan manifests and live objects for removed API versions before upgrading the control plane.
2. Upgrade non-production first with the same add-ons.
3. Upgrade the control plane, then node pools one pool at a time, watching PDBs and pending pods.
4. Skew rules between control plane and node versions are documented; check them rather than recalling.
5. Rollback of a control plane upgrade is often not possible; the plan is a restore or a rebuild, so say so up front.

## Security posture worth checking on any review

- Pod Security admission level for the namespace, run-as non-root, read-only root filesystem, no privilege escalation, dropped capabilities.
- Service account per workload with the minimum role; token automount off where unused.
- Default-deny network policy then explicit allows, on a network plugin that enforces them.
- Secrets mounted rather than in environment variables where the app permits, with encryption at rest verified by the cluster owner.
- Images by digest from an allowed registry, verified at admission.

## Operational hygiene

- Namespace quotas and limit ranges stop one team's runaway from starving others.
- Alert on restarts, pending pods, node pressure, certificate expiry and failed jobs, with owners.
- Keep the cluster's add-ons (ingress, DNS, metrics, mesh) on a tracked upgrade calendar.
- Backups of cluster state and of the persistent volumes behind stateful workloads, restored in a drill.

## Optional upstream

An optional pinned community skill covering Kubernetes failure modes may be installed through the engine registry when the maintainers approve a row.
It does not read the repository, so run it alongside this file's evidence steps and prefer the cluster version's own documentation where they disagree.

## What to ask when evidence is missing

- Which Kubernetes version and distribution and who runs the control plane?
- What do `describe` and the previous container's logs show?
- What are observed memory and CPU peaks over the last month?
- Which add-ons own ingress, DNS, autoscaling and policy?

## Failure modes

- Running a mutating command on production to see what happens.
- Raising limits as the first response to every kill.
- Liveness probes that call dependencies.
- A PDB that makes upgrades impossible and no one notices until the maintenance window.
- Reading only current logs after a restart.
