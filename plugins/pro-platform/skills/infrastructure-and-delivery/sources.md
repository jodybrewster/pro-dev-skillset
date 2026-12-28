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

Terraform, Bicep and Azure DevOps guidance rests on general practice and was not fetched.
Check the current tool documentation for syntax.
