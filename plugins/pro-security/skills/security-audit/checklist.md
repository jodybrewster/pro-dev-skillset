# Security checklist

The one list of control areas.
`challenge.md`, `diff-review.md` and phase 8 of `phases.md` all point here and add only what is specific to their mode.
Use it as a prompt for what to look for.
Never paste it into an output: only the rows that apply and could be broken by a real attacker belong in a finding.

Each row has a question for a plan, a signal to look for in code or config and the OWASP Top 10 category it maps to.
A row that needs more depth names its deeper file.
Output format for anything you find is [finding-record.md](./finding-record.md).

| Area | Plan question | Code or config signal | OWASP |
|---|---|---|---|
| Authentication and sessions | How does the system know who this is? How long does a session or token live and how is it revoked? | Session creation, storage and expiry, JWT lifetime and refresh, reset and magic-link tokens (entropy, expiry, single use), account enumeration, MFA for admin, password policy (length, no forced composition rules) and a breached-password check | A07 |
| Authorization | Who may call this and on which object? Is it enforced on the server or only implied by the UI? | A handler with no policy check, an object read by id with no ownership test, role checks in the client only. Depth: [authz-and-tenant-isolation.md](./authz-and-tenant-isolation.md) | A01 |
| Tenant isolation | Is the tenant taken from the session or from the request? | A query, cache key, job or search index with no tenant scope while its siblings have one. Depth: [authz-and-tenant-isolation.md](./authz-and-tenant-isolation.md) | A01 |
| Workload and role permissions | What is the smallest set of actions and resources this identity needs? | IAM, RBAC or service-account grants with a wildcard action or resource. Read the documented purpose and any exception first. Depth: [authz-and-tenant-isolation.md](./authz-and-tenant-isolation.md) | A01 |
| Input reaching an interpreter | Does outside text reach SQL, a shell, a template, a path, a URL or a prompt? | String-built queries where the interpolated value is attacker-reachable, `exec`, `eval`, template rendering of input, path joins, regex built from input | A03 |
| Secrets and keys | Where do secrets live, who can read them and how do they rotate? | Keys in code, config, fixtures, client bundles, tokens in URLs. Depth: [assurance-controls.md](./assurance-controls.md) | A02 A05 |
| Data minimisation and logging | Is each field collected needed? How long is it kept? What reaches the logs? | Personal data or secrets in logs, whole objects serialised into log lines, no retention rule, no record of auth events. Depth: [assurance-controls.md](./assurance-controls.md) | A09 |
| Cryptography | Is a vetted library and mode used for each purpose? | Hand-rolled schemes, weak or reused IVs, `Math.random` for tokens, fast or unsalted password hashes, MD5 or SHA1 for passwords or integrity, DES or 3DES, ECB mode, non-constant-time secret comparison | A02 |
| Data in transit and at rest | Are credentials and personal data encrypted on the wire and in storage? | Plaintext HTTP or a disabled TLS check for credentials or personal data, unencrypted sensitive data at rest in a database, bucket, volume or backup | A02 |
| Output and deserialisation | Does untrusted data reach a renderer or a loader that can run code? | Raw HTML insertion, disabled escaping, unsanitised markdown links, YAML or pickle style loaders | A03 A08 |
| Outbound requests | Can a user supply a URL the server fetches? | A fetch of a user URL with no host allowlist, open redirects. Path-only control is not SSRF | A10 |
| Webhooks and integrations | Is every inbound call authenticated and protected against replay? | Handler with no signature check, no timestamp window, TLS verification off, OAuth scopes wider than use | A07 A08 |
| Uploads | Where does a file land, who can fetch it and what runs on it? | Type and size checks, storage location, content served from the app origin | A04 A05 |
| Abuse and cost | What can one user make the system spend? | Unbounded calls to a paid API or model, no limit on a login or reset flow | A04 |
| Races and one-time use | Can two requests spend the same balance, quota or token? | Check-then-act on a balance, a one-time token or a coupon with no lock or constraint | A04 |
| Secure defaults and failure modes | What happens when a rule, a flag or a dependency is missing or down? | Default allow, fail open when the auth or limit service is unreachable, a config option whose zero value is the unsafe one. Depth: [assurance-controls.md](./assurance-controls.md) | A05 |
| Dependencies | Is each new dependency needed and who maintains it? | Install scripts, floating versions, abandoned packages, a lockfile not tracked. Depth: [assurance-controls.md](./assurance-controls.md) | A06 |
| CI and deploy | What can a pull request from outside reach? | Triggers that run fork code with secrets, event text in a `run:` step, unpinned third-party actions | A08 |
| Cloud and infrastructure as code | What is reachable from the internet and who may change it? | Public storage, wildcard IAM, open security groups, missing encryption or logging in Terraform, Bicep or manifests. Depth: [assurance-controls.md](./assurance-controls.md) | A05 |
| Agents, tools and MCP | What can the model do and what text can steer it? | A tool manifest granting shell, file write or network with no approval step while the agent reads untrusted text. Depth: [agent-tool-permissions.md](./agent-tool-permissions.md) | LLM |

## Threats per component

For each component or boundary a STRIDE pass asks six questions: can someone pretend to be another actor, change data they should not, deny an action because nothing recorded it, read what they should not, exhaust a shared resource or gain rights they were not given.
Record only the rows with a concrete attack.
A row with none is left out.

## Sources

Paraphrased from the OWASP Cheat Sheet Series (Authorization, Authorization Testing Automation, Multi-Tenant Security, Secrets Management, Logging, Infrastructure as Code Security, Software Supply Chain Security, AI Agent Security) and the OWASP Top 10.
Those texts are CC BY-SA 4.0.
This file restates the ideas in its own words and does not copy them.
