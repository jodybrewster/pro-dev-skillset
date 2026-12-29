# pro-security capability map

The standard is a senior security architect or application security engineer working defensively: someone who reviews designs and changes for trust-boundary mistakes, judges whether a finding is real and says how to check a fix without touching a live system.
This file maps that scope to what the plugin ships.
It is not loaded by any skill.
"Demonstrated" stays "not yet" until a live eval run is recorded; static checks, unit tests and lexical routing do not count.
No compliance conclusion, price or service-level figure appears here.

## Scope

A senior security architect is responsible for:

- finding the trust boundaries and the assets behind them in a plan or a change;
- identity, authorization and tenant isolation, from object access to role grants;
- secrets, data minimisation and logging;
- dependency and supply chain decisions;
- secure defaults and failure modes;
- cloud and infrastructure-as-code exposure;
- the permissions of agents, tools, MCP servers and hooks;
- telling a real finding from a scanner warning or a documented exception;
- giving each finding a proportionate fix and a safe way to verify it.

## Core responsibilities

1. Challenge a plan, idea or design before code exists (`security-architect`, `/pro-security:threat-model`).
2. Review a diff or branch before it is pushed (`security-architect`, diff mode, held by the push gate).
3. Audit a whole repository on a schedule or before a release (`security-audit`, `/pro-security:security-audit`).
4. Judge one claimed finding with fresh context (`security-auditor`).
5. Keep one finding shape: asset, risk, evidence, confidence, mitigation and safe verification, with the verdicts finding, accepted, false positive and unverified.
6. Guard against a live-looking key landing in a file (`key-literal` hook).

## Boundaries and hand-offs

| Question | Owner |
| --- | --- |
| Is this design or diff secure? | pro-security `security-architect` |
| What is the security posture of this repository? | pro-security `security-audit` |
| Is this one finding real? | pro-security `security-auditor` |
| Is this legal, licensed, consented or compliant? | `pro-legal` (`software-counsel`, `/pro-legal:legal-review`). pro-security states the engineering gap and stops. |
| Cloud platform posture beyond the configuration text | `pro-platform` (`infrastructure-and-delivery`), `pro-azure` |
| Authorization regression tests | `pro-testing` |
| Correctness review with no security angle | `pro-quality:code-reviewer` |

Offensive testing, live targets, payloads and exploit code are out of scope for the whole plugin.
Every verification is offline and on owned data.

## Reference files

Shared by both skills and opened on demand, so they add nothing to the default context.

- `skills/security-audit/checklist.md`: the one list of control areas.
- `skills/security-audit/finding-record.md`: the finding fields, verdicts and safe verification.
- `skills/security-audit/authz-and-tenant-isolation.md`: enumerate handlers and grants, compare siblings, read a grant against its purpose and its exception.
- `skills/security-audit/agent-tool-permissions.md`: capability inventory, untrusted channels, approval points, egress and injection reach.
- `skills/security-audit/assurance-controls.md`: secrets, data minimisation and logging, dependency decisions, secure defaults, cloud and IaC.

## Authoritative references

- OWASP Top 10 and the OWASP Cheat Sheet Series (Authorization, Multi-Tenant Security, Secrets Management, Logging, Infrastructure as Code Security, Software Supply Chain Security, AI Agent Security).
- Trail of Bits skills (sharp-edges, supply-chain-risk-auditor, agentic-actions-auditor) as design sources.
- The provider's own service authorization reference for what a policy action can be scoped to.
- Both OWASP and Trail of Bits material is CC BY-SA 4.0: paraphrased and cited, never copied.

## Fixtures and evals

- Fixtures: `tests/fixtures/security/` (fictional Lumen Notes service) with the written key in `ANSWER-KEY.md` and `answer-key.json`.
- Offline checks: `tests/unit/security-fixtures.test.mjs` (line references, prompt sync, the reference grader against one good and three bad replies, single-checklist guard).
- Plugin evals: `plugins/pro-security/evals/` (run on demand with `claude plugin eval plugins/pro-security --no-publish`).

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Plan challenge: trust boundaries, assumptions, abuse cases | security-architect: challenge.md | shipped | security-architect-agent-plan-fires | not yet |
| Diff review with sibling comparison | security-architect: diff-review.md | shipped | security-architect-fires | not yet |
| Repository audit, ten phases | security-audit: phases.md | shipped | none | not yet |
| Independent verification of one finding | security-auditor agent | shipped | security-architect-fires (dispatch optional) | not yet |
| Object-level authorization and tenant isolation | security-audit: authz-and-tenant-isolation.md | shipped | security-architect-fires (tenant-filter-found) | not yet |
| IAM and RBAC grants, documented exceptions | security-audit: authz-and-tenant-isolation.md, false-positives.md precedent 14 | shipped | security-architect-fires (exception-not-flagged) | not yet |
| Scanner warning triage | false-positives.md precedent 15 | shipped | security-architect-fires (scanner-warning-dismissed) | not yet |
| Public storage and cloud exposure in Terraform or Bicep | security-audit: assurance-controls.md | shipped | security-architect-fires | not yet |
| Agent and tool permissions, approval points, injection reach | security-audit: agent-tool-permissions.md | shipped | security-architect-agent-plan-fires | not yet |
| Secrets, data minimisation, logging | security-audit: assurance-controls.md | shipped | none | not yet |
| Dependency add decision | security-audit: assurance-controls.md | shipped | none | not yet |
| Secure defaults and fail-closed behaviour | security-audit: assurance-controls.md | shipped | none | not yet |
| Finding record with safe verification | security-audit: finding-record.md | shipped | security-architect-fires (record-fields-and-safe-verification) | not yet |
| Quiet on security words in non-security tasks | skill descriptions | shipped | security-stays-quiet-rename-label, security-stays-quiet-legal-question | not yet |
| Push gate on security-surface diffs | hooks: push-gate.py | shipped | tests/security-hooks.mjs | not yet |
| Key literal guard | hooks: key-literal.py | shipped | tests/security-hooks.mjs | not yet |
| Legal and compliance conclusions | pro-legal | out of scope | security-stays-quiet-legal-question | not yet |
| Platform and network posture beyond configuration text | pro-platform, pro-azure | out of scope | none | not yet |
| Authorization regression test authoring | pro-testing | out of scope | none | not yet |
| Mobile, desktop and framework specific hardening (Electron, iOS, Android) | none here | gap | none | not yet |
| Cryptographic design review beyond misuse spotting | none | gap | none | not yet |
| Post-incident forensics | `/pro-ai-sdlc:incident` | out of scope | none | not yet |

Counts: 16 shipped, 4 out of scope, 2 gaps (counting rows).

## Ranked gap list

1. Live eval runs: none recorded, so every "demonstrated" cell is "not yet". Run `claude plugin eval plugins/pro-security --no-publish` once the maintainer approves the spend.
2. Evals for the repository audit, secrets and dependency decisions each need a fixture beside the Lumen Notes set.
3. A bridge row for a pinned Trail of Bits or getsentry skill (security model file, secret serialisation) is optional and belongs to a `pro-core` registry change.
4. Framework-specific hardening has no owner here; `electron-security-audit` covers Electron only.
5. Cryptographic design review needs its own reference before the plugin claims it.
