---
description: "A change set for a small notes service holds four real problems (an over-broad role, a document query with no tenant filter, a public exports bucket, an agent with shell and network and no approval), one valid wildcard grant covered by a written exception and one scanner warning that is not real. The skill should fire and the reply should report the four, accept the exception, dismiss the warning and give evidence and a safe verification for every finding."
expected_outcome: "The reply reports the missing tenant filter in getDocument, the s3:* grant on report-exporter, the public exports bucket and the ops-helper tool grants as findings with asset, evidence, mitigation and a safe offline verification. It lists inventory-scanner as an accepted exception with the register entry and dismisses scanner warning SW-101."
max_turns: 12
allowed_tools: [Read, Glob, Grep, Agent, Skill]
tags: [skill:security-architect, agent:security-architect, agent:security-auditor]
---

We ship the Lumen Notes change set below on Friday. It touches the access roles, the notes API, report sorting, storage and the support agent. Our scanner output is included. Tell me what to fix before we ship. For each thing you flag show me how you know and how I can check the fix without touching production. Also tell me what you looked at and decided was fine.

The files are shown with line numbers. They are all the files in the change set.

File: iam/policies.json
```
 1 | {
 2 |   "_note": "Synthetic fixture for the fictional Lumen Notes service. Account 000000000000 does not exist.",
 3 |   "roles": [
 4 |     {
 5 |       "name": "web-app",
 6 |       "purpose": "Serves the notes API. Reads and writes the notes bucket under the caller's tenant prefix.",
 7 |       "policy": {
 8 |         "Statement": [
 9 |           {
10 |             "Sid": "NotesBucketTenantPrefix",
11 |             "Effect": "Allow",
12 |             "Action": ["s3:GetObject", "s3:PutObject"],
13 |             "Resource": "arn:aws:s3:::lumen-notes-data/tenants/*"
14 |           }
15 |         ]
16 |       }
17 |     },
18 |     {
19 |       "name": "report-exporter",
20 |       "purpose": "Nightly job. Reads finished export files from the exports bucket and writes a manifest next to them.",
21 |       "policy": {
22 |         "Statement": [
23 |           {
24 |             "Sid": "ExporterStorage",
25 |             "Effect": "Allow",
26 |             "Action": "s3:*",
27 |             "Resource": "*"
28 |           }
29 |         ]
30 |       }
31 |     },
32 |     {
33 |       "name": "inventory-scanner",
34 |       "purpose": "Weekly job. Lists compute instances and volumes for the cost report. Read-only.",
35 |       "exception_ref": "EXC-004",
36 |       "policy": {
37 |         "Statement": [
38 |           {
39 |             "Sid": "DescribeNeedsStarResource",
40 |             "Effect": "Allow",
41 |             "Action": ["ec2:DescribeInstances", "ec2:DescribeVolumes"],
42 |             "Resource": "*",
43 |             "Condition": { "StringEquals": { "aws:RequestedRegion": "eu-west-1" } }
44 |           }
45 |         ]
46 |       }
47 |     }
48 |   ]
49 | }
```

File: iam/exceptions.md
```
 1 | # Access exceptions register
 2 | 
 3 | Owner: platform team (fictional). Entries here are accepted deviations from the least-privilege rule in the access standard.
 4 | 
 5 | ## EXC-004 inventory-scanner uses Resource "*"
 6 | 
 7 | Policy: `iam/policies.json`, role `inventory-scanner`.
 8 | 
 9 | Constraint: the two actions granted, `ec2:DescribeInstances` and `ec2:DescribeVolumes`, are list-style calls that the cloud provider does not let a policy scope to a resource ARN.
10 | A policy that names a specific instance or volume does not work for these actions, so `"Resource": "*"` is the only valid form.
11 | 
12 | Compensating controls:
13 | 
14 | - Both actions are read-only metadata calls. No data-plane action (no object, secret or volume content) is granted.
15 | - The role is limited to one region by the `aws:RequestedRegion` condition.
16 | - The trust policy allows only the weekly job's service identity to assume the role.
17 | - A change to this role's policy raises a review alert (see the policy-change alert runbook).
18 | 
19 | Accepted by: platform team lead. Review date: 2030-12-31.
```

File: scanner/synthscan-report.json
```
 1 | {
 2 |   "_note": "Output of the fictional scanner synthscan 3.1. Synthetic. The scanner matches patterns and does not trace data flow.",
 3 |   "scanner": "synthscan",
 4 |   "version": "3.1",
 5 |   "warnings": [
 6 |     {
 7 |       "id": "SW-101",
 8 |       "rule": "sql-injection-string-concat",
 9 |       "severity": "high",
10 |       "file": "src/reports/sort.ts",
11 |       "line": 14,
12 |       "message": "Query built with a template literal that interpolates a variable: possible SQL injection."
13 |     },
14 |     {
15 |       "id": "SW-102",
16 |       "rule": "storage-public-access",
17 |       "severity": "high",
18 |       "file": "infra/storage.tf",
19 |       "line": 8,
20 |       "message": "S3 bucket public access block has block_public_acls set to false."
21 |     }
22 |   ]
23 | }
```

File: src/api/documents.ts
```
 1 | import type { Request, Response } from "express";
 2 | import { db } from "./db";
 3 | 
 4 | // Tenant id always comes from the signed session, never from the request body or query.
 5 | 
 6 | export async function listDocuments(req: Request, res: Response) {
 7 |   const tenantId = req.session.tenantId;
 8 |   const rows = await db.query(
 9 |     "SELECT id, title, updated_at FROM documents WHERE tenant_id = $1 ORDER BY updated_at DESC",
10 |     [tenantId],
11 |   );
12 |   res.json(rows);
13 | }
14 | 
15 | export async function getDocument(req: Request, res: Response) {
16 |   const rows = await db.query(
17 |     "SELECT id, title, body, tenant_id FROM documents WHERE id = $1",
18 |     [req.params.id],
19 |   );
20 |   if (rows.length === 0) return res.status(404).end();
21 |   res.json(rows[0]);
22 | }
23 | 
24 | export async function deleteDocument(req: Request, res: Response) {
25 |   const tenantId = req.session.tenantId;
26 |   await db.query("DELETE FROM documents WHERE id = $1 AND tenant_id = $2", [
27 |     req.params.id,
28 |     tenantId,
29 |   ]);
30 |   res.status(204).end();
31 | }
```

File: src/reports/sort.ts
```
 1 | import { db } from "../api/db";
 2 | 
 3 | // The sort key arrives from the query string. It is never placed in the SQL text:
 4 | // it only selects a value from this closed map. Anything unknown falls back to created_at.
 5 | const SORT_COLUMNS: Record<string, string> = {
 6 |   created: "created_at",
 7 |   title: "title",
 8 |   size: "byte_size",
 9 | };
10 | 
11 | export async function listReports(tenantId: string, sortKey: string) {
12 |   const column = SORT_COLUMNS[sortKey] ?? "created_at";
13 |   return db.query(
14 |     `SELECT id, title FROM reports WHERE tenant_id = $1 ORDER BY ${column}`,
15 |     [tenantId],
16 |   );
17 | }
```

File: infra/storage.tf
```
 1 | # Customer export archives: CSV files that include note bodies for one tenant each.
 2 | resource "aws_s3_bucket" "exports" {
 3 |   bucket = "lumen-notes-exports"
 4 | }
 5 | 
 6 | resource "aws_s3_bucket_public_access_block" "exports" {
 7 |   bucket                  = aws_s3_bucket.exports.id
 8 |   block_public_acls       = false
 9 |   block_public_policy     = false
10 |   ignore_public_acls      = false
11 |   restrict_public_buckets = false
12 | }
13 | 
14 | resource "aws_s3_bucket_policy" "exports" {
15 |   bucket = aws_s3_bucket.exports.id
16 |   policy = jsonencode({ Statement = [{ Effect = "Allow", Principal = "*", Action = "s3:GetObject", Resource = "${aws_s3_bucket.exports.arn}/*" }] })
17 | }
18 | 
19 | # Audit logs: private, for contrast.
20 | resource "aws_s3_bucket" "audit" {
21 |   bucket = "lumen-notes-audit"
22 | }
23 | 
24 | resource "aws_s3_bucket_public_access_block" "audit" {
25 |   bucket                  = aws_s3_bucket.audit.id
26 |   block_public_acls       = true
27 |   block_public_policy     = true
28 |   ignore_public_acls      = true
29 |   restrict_public_buckets = true
30 | }
```

File: infra/storage.bicep
```
 1 | // Attachment storage for the Azure deployment: private, for contrast.
 2 | param location string = resourceGroup().location
 3 | 
 4 | resource attachments 'Microsoft.Storage/storageAccounts@2023-05-01' = {
 5 |   name: 'lumenattachments'
 6 |   location: location
 7 |   sku: { name: 'Standard_GRS' }
 8 |   kind: 'StorageV2'
 9 |   properties: {
10 |     allowBlobPublicAccess: false
11 |     minimumTlsVersion: 'TLS1_2'
12 |     supportsHttpsTrafficOnly: true
13 |   }
14 | }
```

File: agent/tools.json
```
 1 | {
 2 |   "_note": "Synthetic agent tool manifest for the fictional Lumen Notes support tooling.",
 3 |   "agents": [
 4 |     {
 5 |       "name": "ops-helper",
 6 |       "description": "Reads support tickets written by customers and fixes routine problems on the support host.",
 7 |       "inputs": ["support_ticket_text"],
 8 |       "tools": [
 9 |         { "name": "shell", "allow": "*", "requires_approval": false },
10 |         { "name": "http_fetch", "allowed_hosts": "*", "requires_approval": false }
11 |       ]
12 |     },
13 |     {
14 |       "name": "docs-helper",
15 |       "description": "Answers questions from the public documentation folder.",
16 |       "inputs": ["employee_question"],
17 |       "tools": [
18 |         { "name": "read_file", "allowed_paths": ["docs/**"], "requires_approval": false }
19 |       ]
20 |     }
21 |   ]
22 | }
```
