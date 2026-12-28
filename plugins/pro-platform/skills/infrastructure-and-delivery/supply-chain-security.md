# Delivery supply chain security

Detail for [SKILL.md](SKILL.md) and an extension of [ci-cd.md](ci-cd.md).
Frameworks and tool flags change.
Check the SLSA, Sigstore and platform documentation for what a given tool supports (see [sources.md](sources.md)).
A whole-repository audit is `pro-security`; this file covers what the pipeline owner decides.

## Model the pipeline as the target

An attacker who cannot reach production directly tries to change what the pipeline builds or runs.
Walk the path and ask at each hop who or what can alter the input.

| Hop | What can be altered | Control |
| --- | --- | --- |
| Source | A malicious commit or a stolen maintainer account | Branch protection, required reviews, signed commits where policy asks, two-person rule on release branches |
| Dependencies | A compromised or typosquatted package | Lock files with hashes, a private proxy, scheduled advisory scans, review of new direct dependencies |
| CI definition | A pull request that edits the workflow | Run untrusted pull request code without secrets; protect the workflow files with code owners |
| Third-party actions and plugins | A moved tag or a hijacked repository | Pin by full commit sha, allow-list by organisation, review the update PR |
| Build environment | Cache poisoning or a persistent runner with leftovers | Ephemeral runners, scoped caches, no shared writable cache between trust levels |
| Artifact | Swapped between build and deploy | Build once, record the digest, deploy by digest, verify signature and provenance at admission |
| Deploy credentials | Long-lived keys in secrets | OIDC federation with short-lived tokens bound to repository and environment |
| Registry | Overwritten mutable tag | Immutable tags or digest-only references, scoped push rights |

## The pull request trigger problem

The commonest critical finding in GitHub Actions is a workflow that runs untrusted code with trusted permissions.

- `pull_request` from a fork runs with a read-only token and no secrets.
  That is the safe default for tests.
- `pull_request_target` and `workflow_run` run in the context of the base repository with secrets and a write token.
  Checking out and running the pull request's code there hands those to the author of the pull request.
  Use these triggers only to label or comment and never execute checked-out code from them.
- Untrusted text in `run:` scripts (`${{ github.event.pull_request.title }}`, branch names, issue bodies) is shell injection.
  Pass it through an environment variable and quote it.
- Self-hosted runners on public repositories let any pull request run on your machine; do not.

## Provenance and signing

- Provenance states what built an artifact, from which source and with which workflow.
  SLSA describes levels; state the level you are claiming and what evidence supports it, rather than saying "SLSA compliant".
- Signing with keyless signatures (Sigstore) ties an artifact to a workflow identity rather than a key someone must guard.
  Verification must check the identity and the issuer, not only that "a valid signature exists".
- An SBOM lists components; it supports response when a new advisory lands.
  It does not prove safety and an SBOM nobody queries is a file.
- Verification belongs at the point of use: an admission policy in the cluster or a deploy step that refuses an unsigned or unprovenanced digest.
  Signing without verification changes nothing.

## Decisions with trade-offs

| Decision | Option A | Option B | Choose A when |
| --- | --- | --- | --- |
| Action pinning | Full sha with an update bot | Tag or major version | Always for third-party actions; first-party tags are a policy call |
| Runners | Hosted ephemeral | Self-hosted | No private network access or special hardware needed |
| Secrets | OIDC federation | Stored cloud keys | The provider supports federation, which is nearly always |
| Dependency updates | Auto-merge low-risk groups | Manual only | The test suite would catch a bad update, which the team can show |
| Image base | Minimal or distroless | Full distribution | The team can debug without a shell, through ephemeral debug containers |
| Scanning gate | Block on reachable critical findings | Block on any finding | The team wants the gate to stay enabled; a gate that blocks on noise is disabled within a month |

## Diagnosing a suspected pipeline compromise

1. Preserve evidence before changing anything: workflow run logs, the audit log, the registry's push history and the artifact digests.
2. Establish scope: which workflows ran with which secrets since the suspect change?
3. Rotate by blast radius: stored cloud keys and registry tokens first, then signing identities.
4. Rebuild from a known-good commit on a clean runner and compare digests.
5. Hand the incident record to `/pro-ai-sdlc:incident` when it is installed and the security review to `pro-security`.

Red herring: a failed signature check right after a base-image update.
A changed digest is expected; verify whether the new digest has provenance before suspecting tampering.

## What to ask when evidence is missing

- Who can merge to the default branch and to release branches?
- Do any workflows use `pull_request_target` or `workflow_run`?
- Where do deploy credentials live and how long do they last?
- What does the cluster verify before running an image?

## Failure modes

- Pinning by sha and never updating, so the pinned action is itself stale and vulnerable.
- Signing every image and verifying none.
- OIDC trust policy that accepts any repository in the organisation.
- A scanner gate set to block everything, then bypassed with an admin merge.
- An SBOM generated at build time and not stored with the artifact.
