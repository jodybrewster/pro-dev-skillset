# CI/CD

Covers GitHub Actions and Azure DevOps.
Check current documentation for syntax (see [sources.md](sources.md), fetched 2026-12-28).
This file designs pipelines.
Whether a release goes out is `/pro-ship:ship`.

## Least-privilege tokens

- Set the workflow default to read-only: `permissions: contents: read`.
  Grant `write` per job and only for the scope that job needs.
- `permissions: write-all` and an unset default on an old repo setting are both findings.
- Pull requests from forks must not run with secrets or write tokens.
  Treat `pull_request_target` and `workflow_run` triggers as high risk because they run with repo context.
- Never interpolate untrusted values such as a PR title or branch name straight into a `run:` script.
  Pass them through an environment variable.
- Azure DevOps: scope service connections to one resource group or one environment and restrict which pipelines may use each.

## OIDC federation instead of stored cloud secrets

- The job asks the platform for a short-lived token and the cloud provider trusts that token.
  No long-lived key sits in repository secrets.
- In GitHub Actions the job needs `id-token: write`.
  Give it to the one job that deploys.
- The cloud-side trust rule names the repo and a branch or environment, not the whole organisation.
- Azure DevOps uses workload identity federation on the service connection for the same effect.
- A stored cloud key in secrets is a finding even when it is rotated.
  Plan its removal and say what breaks first.

## Third-party actions and supply chain

- Pin third-party actions to a full commit sha with the version in a comment.
  A tag can be moved by whoever controls the action's repo.
- Verify the sha belongs to the action's repo and not a fork.
- Let a dependency bot propose sha bumps so pinning does not rot.
- Prefer actions from the platform or from a publisher the team has reviewed.
  Read the action source for anything that touches secrets.
- Pin container images used in jobs and service containers.
- Restrict allowed actions at the organisation level where the platform supports it.
- Azure DevOps: pin extension and template versions and reference templates by ref.

## Caching and speed

- Cache dependency downloads with a key built from the lock file hash.
- Never cache anything holding secrets or build outputs that bypass the clean build.
- Split slow tests from fast checks so a pull request gets quick feedback first.
- Cancel superseded runs on the same ref with a concurrency group.
  Do not cancel deploy jobs mid-flight.
- Set job timeouts so a hung step does not hold a runner.

## Environments and protection rules

- One named environment per stage: dev, staging, prod.
- Prod requires a reviewer, restricts to the protected branch and holds the cloud trust rule for prod only.
- Environment secrets and variables sit on the environment, never at repo scope when only one stage needs them.
- Deploy jobs reference the environment so the rules apply.
- Azure DevOps uses environments with approvals and checks the same way.

## Promotion between environments

- Build once and promote the same artifact or image digest through every stage.
  Rebuilding per environment ships something that was never tested.
- Each stage runs its own smoke check and stops the chain on failure.
- Config differs by input, not by rebuild.
- The pipeline records which version is live where.
  Use `/pro-ship:deployed` to write the deploy record after a deploy.
- Rollback is the previous artifact through the same stages, with the same protection rules.
- Expand-and-contract schema changes so the previous version still runs against the new schema.

## Pipeline review checklist

- Read-only default permissions.
- No stored cloud secret and OIDC on the deploying job.
- Every third-party action pinned by sha.
- No untrusted input in `run:` scripts.
- Plan or what-if on pull requests and a protected environment before apply.
- One build promoted through stages.
- Concurrency and timeouts set.
- A rollback that is the same path as a rollout.
