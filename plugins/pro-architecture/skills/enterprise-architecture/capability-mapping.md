# Capability mapping

How to derive business capabilities from what the repositories and documents show and how to record them.

## Deriving capabilities

Start from verbs and nouns the business uses, not from folder names.
A capability is something the organisation does ("onboard a customer", "price a policy"), stable even when systems change.

Sources, in order of reliability:

1. Documents the person names: strategy notes, org charts, process docs.
2. README and design docs in each repository.
3. API routes, event names and database table names, which show what a system actually does.
4. CODEOWNERS, commit authors and on-call files for who owns it.
5. Infrastructure and CI files for where it runs and what it connects to.

Name capabilities at one level of detail.
Three to five levels is a common depth; stop where ownership changes.
When two systems use different words for the same capability, record both words and one agreed name.

## Evidence rules

- Every cell cites a path, a document or the word ASSUMED.
- Owner means a named team or role found in a file.
  Leave it UNKNOWN when no file says.
- Cost and headcount come only from a source the person supplies, with its date.
- Data entries name the store and the kind of data, not guesses about volume.

## Capability-to-system matrix

| Capability | System | Role (system of record, consumer, duplicate) | Owner | Data held | Runtime and support status | Cost (source, date) | Evidence |
|---|---|---|---|---|---|---|---|
| Customer identity | harbor-crm | duplicate | UNKNOWN | name, email, phone | end-of-life framework | UNKNOWN | `harbor-crm/package.json` |

One row per capability and system pair.
A capability with two or more systems in the role "system of record" is a duplication finding.
A capability with no system is a gap, which may be a visibility gap.

## Ownership and data

Add a second table when data matters: data entity, system of record, copies elsewhere, who may change it.
Two systems that both accept writes for one entity is the most common source of reconciliation cost.

## Multiple repositories

List the in-scope repositories at the top with the commit or date read.
Do not follow links to repositories that were not named.
Record each such link under visibility gaps.
