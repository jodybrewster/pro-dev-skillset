# Progressive delivery

Detail for [SKILL.md](SKILL.md).
Controllers and field names differ by tool and version: check the documentation of the one in use (see [sources.md](sources.md)).
Whether a release goes out at all belongs to `/pro-ship:ship`; this file covers how a release that has been approved reaches users safely.

## The strategies

| Strategy | How it works | Fits | Cost and trap |
| --- | --- | --- | --- |
| Rolling update | Replace pods gradually | Stateless services with backward compatible changes | Old and new versions serve together; no fast revert of traffic, only a new rollout |
| Blue-green | Two full stacks and a traffic switch | Fast rollback, big-bang cutover, strict test in the idle stack | Double capacity during the switch; the database is shared so schema must work for both |
| Canary | A small share of traffic to the new version, increased in steps | Risky or unmeasured changes with good telemetry | Needs a signal that detects harm at a small share; low traffic makes the signal noisy |
| Feature flag | Code ships dark and is enabled by rule | Decouple deploy from release, per-cohort rollout, kill switch | Flag debt; combinatorial states; the flag service is now a dependency |
| Shadow or mirror | Copy traffic to the new version, discard its responses | Validate behaviour with no user impact | Side effects must be stubbed or the shadow double-writes |

Pick by what you can detect and how fast you can undo.
Without a trustworthy signal a canary is a slow rolling update with extra steps.

## Make the canary decision automatic and boring

1. Choose analysis signals from the service's SLIs: error ratio, latency percentile and one business signal if one exists.
   Thresholds come from the SLO or from the person; if neither exists they are UNSET and the first task is to set them.
2. Compare canary to baseline at the same time, not to yesterday.
3. Define the steps and the dwell time per step.
   Dwell must be long enough to collect enough requests to see a failure at that share; compute this from real traffic, labelled as an estimate.
4. Define abort: a failed analysis rolls back automatically and pages nobody unless rollback fails.
5. Define who can pause or promote by hand and how that is audited.
6. Rehearse the abort path in a non-production environment.

## Compatibility is the real constraint

Two versions run at once in every strategy except a full stop-and-start.
So every change must tolerate the neighbour version.

- Database: expand, migrate, contract.
  Add the new column or table, deploy code that writes both and reads the new, backfill, then remove the old in a later release.
  Dropping or renaming in the same release as the code breaks the old pods.
- API and events: add fields, never repurpose them; consumers ignore unknown fields.
- Caches and sessions: a changed serialisation format must be readable by the previous version for one release.
- Feature flags: a flag evaluated differently by two versions gives users inconsistent behaviour; evaluate on a stable key.

## Kubernetes rollout mechanics

- `maxSurge` and `maxUnavailable` set the speed and the capacity floor during a rolling update.
  With few replicas and `maxUnavailable` above zero, a rollout can drop capacity below load.
- Readiness decides when a pod receives traffic.
  A readiness probe that passes before caches warm sends traffic to a cold pod.
- `minReadySeconds` and a startup probe guard slow starts.
- Graceful termination: a pre-stop delay and a sufficient termination grace period let the endpoint removal propagate before the process exits, otherwise connections drop during rollout.
- A PodDisruptionBudget protects voluntary disruptions such as node drains, not rollouts.
- `kubectl rollout undo` reverts the pod template only.
  It does not revert the database, the config map referenced by name or an external flag.

## Diagnosing a bad rollout from partial evidence

1. Timeline: when did the deploy start, when did the symptom start and what else changed (config, flag, dependency, traffic)?
   Correlation to the deploy is a hypothesis until the symptom tracks the new version's share.
2. Split the metrics by version label.
   An error rise present on both old and new pods is not caused by the new code.
3. Check traffic shape: a marketing send or a batch job can explain latency regardless of the release.
4. Check the shared dependencies: the database, the queue and the third-party API.
5. Decide rollback or roll forward by time to restore and risk, not by pride.
   Roll back first when the previous version is known good and compatible with current data.

Red herring: a log line that appears at the deploy time.
A warning present in the previous version's logs at the same rate is not new.

## What to ask when evidence is missing

- What does the service's SLO or the owner say counts as harm?
- Do old and new versions share a database schema and a cache?
- How is traffic split (mesh, ingress, load balancer, flag) and how fast can it be changed?
- Who can abort and from where?

## Failure modes

- A canary judged on average latency when the harm is in the tail.
- Auto-promotion with no minimum request count.
- A flag that has no owner, no expiry and no off-by-default test.
- Rolling back code and leaving the migration behind.
- Blue-green with a shared singleton job that now runs twice.
