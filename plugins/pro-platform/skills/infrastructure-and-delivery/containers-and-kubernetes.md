# Containers and Kubernetes

Fields and defaults change between releases.
Check the documentation for the cluster version in use (see [sources.md](sources.md), fetched 2026-12-28).

## Image build

- Multi-stage builds: compile in a build stage and copy only the artifact into a small runtime stage.
- Pick a base image the team can patch.
  Pin it by digest or an exact tag, never `latest`.
- Smaller images pull faster and carry fewer packages to patch.
  Measure the size with `docker image ls` rather than guessing.
- Run as a non-root user with a numeric uid.
  Drop the shell and the package manager from the runtime stage where the app allows it.
- Order layers so dependency install is cached before source copy.
- Keep a `.dockerignore` that excludes `.git`, local env files and build output.
- Never `COPY` a secret into a layer.
  Use build secrets for credentials needed at build time.
- Add a `HEALTHCHECK` for plain Docker or compose deployments.
  Under Kubernetes the probes below replace it.
- Scan images in the pipeline and rebuild on a schedule so base image fixes arrive.

## Resources

- Set requests from measured usage.
  Requests drive scheduling.
- Memory limit equal to or near the request avoids surprise kills from overcommit.
  A CPU limit can throttle a healthy service, so set one only with evidence and say why.
- A container with no request lands as best effort and is the first to be evicted.
- Namespaces carry a quota and a default so a missing field cannot starve a node.
- Autoscaling on CPU needs a CPU request.
  See [finops cost levers](../finops/cost-levers.md) for the cost side.

## Probes

- Readiness decides whether traffic is sent.
  It should fail when a dependency the request path needs is down.
- Liveness decides whether the container is restarted.
  It must not depend on downstream services or a dependency outage restarts every pod.
- Startup probe protects a slow start so liveness does not kill it.
- A missing readiness probe sends traffic to a pod that is still booting.
- Pick timeouts and thresholds from measured start and response times and mark them as assumptions until measured.

## Disruption and rollout

- A PodDisruptionBudget keeps enough replicas during voluntary disruptions such as node drains.
  A budget of one replica on a single-replica workload blocks every drain, so state the trade-off.
- Two or more replicas spread over nodes or zones with topology spread constraints for anything user facing.
- Rolling update with `maxUnavailable` and `maxSurge` chosen from capacity.
  Readiness gates the rollout.
- Blue-green or canary when a bad version must be cut off without a new rollout.
  The traffic switch is a config change, so it is also the rollback.
- `preStop` and `terminationGracePeriodSeconds` let in-flight requests finish.
- Database migrations run as a separate step that is backwards compatible with the previous version.

## Config and secrets

- Config in ConfigMaps or an external config service, versioned with the release.
- Secret objects are base64 encoded and stored unencrypted by default.
  Enable encryption at rest and restrict read access with RBAC.
- Prefer an external secret store synced or mounted at runtime.
- Mount secrets as files or inject them per container rather than putting values in manifests.
- Never put a secret in an image, a chart default or a Git-tracked values file.

## Network and access

- Start from default deny ingress and egress per namespace and then allow named flows.
  A network policy only works when the cluster's network plugin enforces it, so check.
- Allow DNS egress explicitly or pods stop resolving names.
- One ServiceAccount per workload with the minimum RBAC.
  Turn off token automount where the pod does not call the API.
- Public endpoints (LoadBalancer, Ingress, NodePort) are listed and justified.
- Pod security settings: `runAsNonRoot`, `readOnlyRootFilesystem` where possible, `allowPrivilegeEscalation: false` and dropped capabilities.

## Review checklist

- Image pinned and built multi-stage as non-root.
- Requests set and limits justified.
- Readiness and liveness probes with different purposes.
- Two or more replicas, a PodDisruptionBudget and a spread rule.
- Secrets outside Git and encrypted at rest.
- Default-deny network policy with named allows.
- A documented rollback: previous image or chart revision through the same pipeline.
