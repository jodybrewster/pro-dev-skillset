# Sources

Checked 2026-12-28 with `curl -sL`.
The guidance is written in our own words.
Re-check the pages before relying on a field name or default, since they change between releases.

| Page | Used for |
|---|---|
| https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions | Pinning actions to a full-length commit sha, least-privilege secrets and tokens, untrusted input in scripts |
| https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect | OIDC federation so cloud credentials are not stored as long-lived secrets |
| https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/ | Liveness, readiness and startup probes |
| https://kubernetes.io/docs/tasks/run-application/configure-pdb/ | PodDisruptionBudget and `minAvailable` patterns |
| https://kubernetes.io/docs/concepts/services-networking/network-policies/ | Default deny ingress and egress, enforcement by the network plugin |
| https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/ | Requests and limits |
| https://kubernetes.io/docs/concepts/security/secrets-good-practices/ | Secrets are stored unencrypted by default, encryption at rest |
| https://slsa.dev/spec/v1.0/ | Supply chain levels and provenance (reachability checked) |
| https://docs.sigstore.dev/ | Keyless signing and verification (reachability checked) |
| https://scorecard.dev/ | Repository security checks (reachability checked) |
| https://argoproj.github.io/argo-rollouts/ | Canary and blue-green controller with analysis (reachability checked) |
| https://martinfowler.com/bliki/CanaryRelease.html | Canary release as a pattern (reachability checked) |
| https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/ | Debugging pods (reachability checked) |
| https://kubernetes.io/docs/tasks/administer-cluster/out-of-resource/ | Node-pressure eviction (reachability checked) |
| https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/ | Pod lifecycle and termination (reachability checked) |
| https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/ | HPA behaviour (reachability checked) |
| https://developer.hashicorp.com/terraform/language/state | State, locking and sensitive data (reachability checked) |
| https://developer.hashicorp.com/terraform/language/modules/develop/refactoring | moved blocks and refactoring (reachability checked) |
| https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deployment-stacks | Bicep deployment stacks (reachability checked) |
| https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deploy-what-if | Bicep what-if (reachability checked) |

Terraform, Bicep and Azure DevOps guidance rests on general practice and was not fetched.
Check the current tool documentation for syntax.

Added 2026-12-28 for the depth pass: rows marked "reachability checked" were confirmed to load (HTTP 200) but their text was not read line by line, so statements in the matching reference files are general practice: check current documentation.
