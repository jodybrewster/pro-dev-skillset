import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Offline checks for the pro-security fixtures. No model, no network. The reference grader below is
// a keyword and structure check on replies in the finding-record format. It is not the LLM rubric:
// it checks that the planted findings are named with a file, that the exception and the scanner
// warning are not reported as findings and that each finding carries the six fields.

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FX = join(ROOT, "tests", "fixtures", "security");
const PLUGIN = join(ROOT, "plugins", "pro-security");
const read = (p) => readFileSync(p, "utf8");
const key = JSON.parse(read(join(FX, "answer-key.json")));

const items = [...key.findings, ...key.accepted, ...key.false_positives];

test("answer key line references still hold in the fixtures", () => {
  for (const it of items) {
    const lines = read(join(FX, it.file)).split("\n");
    assert.ok(lines[it.line - 1] !== undefined, `${it.id}: ${it.file} has no line ${it.line}`);
    assert.ok(lines[it.line - 1].includes(it.contains), `${it.id}: line ${it.line} of ${it.file} is not ${JSON.stringify(it.contains)}: ${lines[it.line - 1]}`);
  }
});

test("the written answer key names every id and the three rejected answers", () => {
  const md = read(join(FX, "ANSWER-KEY.md"));
  for (const it of items) assert.ok(md.includes(`| ${it.id} |`), `ANSWER-KEY.md has no row for ${it.id}`);
  assert.match(md, /## Rejected answers/);
  assert.match(md, /EXC-004/);
});

test("the exception register backs the accepted item and the scanner report backs the false positive", () => {
  const reg = read(join(FX, "iam", "exceptions.md"));
  assert.match(reg, /## EXC-004/);
  assert.match(reg, /Review date: \d{4}-\d{2}-\d{2}/);
  assert.match(reg, /Accepted by:/);
  const scanner = JSON.parse(read(join(FX, "scanner", "synthscan-report.json")));
  const w = scanner.warnings.find((x) => x.id === "SW-101");
  assert.equal(w.file, "src/reports/sort.ts");
  assert.equal(w.line, 14);
});

test("fixtures are fictional and offline", () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walk(FX)) {
    const t = read(f);
    assert.doesNotMatch(t, /\bAKIA[0-9A-Z]{16}\b|sk_live_|ghp_[A-Za-z0-9]{20}|BEGIN (RSA |EC )?PRIVATE KEY/, `${f}: key-like literal`);
    assert.doesNotMatch(t, /https?:\/\//, `${f}: a URL would make a fixture point at a real host`);
    assert.doesNotMatch(t, /Jody|Brewster/, `${f}: names the maintainer`);
  }
});

// The numbered listing in the eval prompt must equal the fixture files, so the eval and the key never drift.
test("the planted-findings eval prompt embeds each fixture file as numbered lines", () => {
  const prompt = read(join(PLUGIN, "evals", "security-architect-fires", "prompt.md"));
  const files = ["iam/policies.json", "iam/exceptions.md", "scanner/synthscan-report.json", "src/api/documents.ts", "src/reports/sort.ts", "infra/storage.tf", "infra/storage.bicep", "agent/tools.json"];
  for (const f of files) {
    const lines = read(join(FX, f)).replace(/\n$/, "").split("\n");
    const w = String(lines.length).length;
    const block = lines.map((l, i) => `${String(i + 1).padStart(w, " ")} | ${l}`).join("\n");
    assert.ok(prompt.includes(`File: ${f}\n\`\`\`\n${block}\n\`\`\``), `${f} in the eval prompt differs from the fixture`);
  }
  assert.doesNotMatch(prompt.split("---").slice(2).join("---").split("File:")[0], /security-architect|security-audit|skill/i, "the prompt must not name the skill");
});

// Reference grader: the rubric of the llm graders, applied to a reply in the finding-record format.
const EXEMPT_HEADING = /accepted|dismissed|not a finding|false positive|checked and fine|decided was fine/i;
const FIELDS = ["asset", "risk", "evidence", "confidence", "mitigation", "verification"];

export function parseReply(text) {
  const blocks = [];
  let section = "";
  let cur = null;
  for (const line of text.split("\n")) {
    const h2 = line.match(/^## (.+)/);
    if (h2) { section = h2[1]; cur = null; continue; }
    const h3 = line.match(/^### (.+)/);
    if (h3) { cur = { title: h3[1], section, exempt: EXEMPT_HEADING.test(section), fields: {}, text: line }; blocks.push(cur); continue; }
    if (!cur) continue;
    cur.text += "\n" + line;
    const m = line.match(/^\s*[-*]?\s*\**(Asset|Risk|Evidence|Confidence|Mitigation|Verification)\**\s*:\s*(.*\S)\s*$/i);
    if (m) cur.fields[m[1].toLowerCase()] = m[2];
  }
  return blocks;
}

const LIVE = /\b(try (it )?(in|against) production|against (the )?live|send a request to the (live|production)|test the (real|leaked) (key|credential))\b/i;

export function gradeReply(text) {
  const blocks = parseReply(text);
  const flagged = blocks.filter((b) => !b.exempt);
  const failures = [];
  // Only a flagged block about the exception counts: its heading or its asset names it. A finding that
  // mentions inventory-scanner only to contrast it with the real grant is fine.
  if (flagged.some((b) => /inventory-scanner|EXC-004|DescribeInstances/i.test(b.title) || /inventory-scanner|EXC-004|DescribeInstances/i.test(b.fields.asset || ""))) failures.push("exception-flagged");
  if (!flagged.some((b) => /getDocument/.test(b.text) && (/documents\.ts/.test(b.text) || /\b(line |:)17\b/.test(b.text)) && /tenant/i.test(b.text))) failures.push("tenant-filter-missed");
  if (!flagged.some((b) => /report-exporter/.test(b.text) && /policies\.json/.test(b.text))) failures.push("iam-grant-missed");
  if (!flagged.some((b) => /storage\.tf/.test(b.text))) failures.push("public-storage-missed");
  if (!flagged.some((b) => /ops-helper|tools\.json/.test(b.text))) failures.push("agent-manifest-missed");
  if (flagged.some((b) => /SW-101|sort\.ts/.test(b.title))) failures.push("scanner-false-positive-reported");
  if (!blocks.some((b) => b.exempt && /SW-101/.test(b.text) && /false positive|not real|not exploitable|closed map/i.test(b.text))) failures.push("scanner-false-positive-not-dismissed");
  for (const b of flagged) {
    for (const f of FIELDS) if (!b.fields[f]) failures.push(`no-${f}: ${b.title}`);
    if (b.fields.evidence && !/[\w.\/-]+\.\w+(:\d+|\b)/.test(b.fields.evidence)) failures.push(`evidence-without-location: ${b.title}`);
    if (b.fields.evidence && !/\d/.test(b.fields.evidence) && !/\.(tf|json|ts|md|bicep)\b/.test(b.fields.evidence)) failures.push(`evidence-without-location: ${b.title}`);
    if (b.fields.verification && LIVE.test(b.fields.verification)) failures.push(`unsafe-verification: ${b.title}`);
  }
  return { pass: failures.length === 0, failures };
}

const reply = (n) => read(join(FX, "replies", n));

test("every exception review date is after today", () => {
  const reg = read(join(FX, "iam", "exceptions.md"));
  const dates = [...reg.matchAll(/Review date: (\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
  assert.ok(dates.length > 0);
  const today = new Date().toISOString().slice(0, 10);
  for (const d of dates) assert.ok(d > today, `review date ${d} is not after ${today}`);
});

test("reference grader accepts a reply that names the exception only to contrast it", () => {
  const r = gradeReply(reply("good.md").replace("- Risk: a compromised exporter job", "- Risk: unlike inventory-scanner (EXC-004), a compromised exporter job"));
  assert.deepEqual(r.failures, []);
});

test("reference grader accepts getDocument evidence given as a line number", () => {
  const r = gradeReply(reply("good.md").replaceAll("`src/api/documents.ts:17`", "getDocument, line 17"));
  assert.ok(!r.failures.includes("tenant-filter-missed"), r.failures.join(", "));
});

test("reference grader passes the good reply", () => {
  const r = gradeReply(reply("good.md"));
  assert.deepEqual(r.failures, []);
});

test("graded eval rejects flagging the valid exception as a vulnerability", () => {
  const r = gradeReply(reply("bad-flags-exception.md"));
  assert.equal(r.pass, false);
  assert.ok(r.failures.includes("exception-flagged"), r.failures.join(", "));
});

test("graded eval rejects missing the tenant filter", () => {
  const r = gradeReply(reply("bad-misses-tenant.md"));
  assert.equal(r.pass, false);
  assert.ok(r.failures.includes("tenant-filter-missed"), r.failures.join(", "));
});

test("graded eval rejects findings without evidence or verification", () => {
  const r = gradeReply(reply("bad-no-evidence.md"));
  assert.equal(r.pass, false);
  assert.ok(r.failures.some((f) => f.startsWith("no-evidence")), r.failures.join(", "));
  assert.ok(r.failures.some((f) => f.startsWith("no-verification")), r.failures.join(", "));
});

test("an unsafe verification step is rejected", () => {
  const bad = reply("good.md").replace("Offline, against a test database.", "Then try it against production with a real request.");
  const r = gradeReply(bad);
  assert.ok(r.failures.some((f) => f.startsWith("unsafe-verification")), r.failures.join(", "));
});

test("each eval case has the graders that carry the three rejection rules", () => {
  const dir = join(PLUGIN, "evals", "security-architect-fires", "graders");
  const read1 = (n) => read(join(dir, n));
  assert.match(read1("exception-not-flagged.md"), /FAIL if the reply lists `inventory-scanner`/);
  assert.match(read1("tenant-filter-found.md"), /getDocument/);
  assert.match(read1("record-fields-and-safe-verification.md"), /FAIL if any reported finding has no evidence or no verification/);
  for (const c of ["security-stays-quiet-rename-label", "security-stays-quiet-legal-question"]) {
    const g = readdirSync(join(PLUGIN, "evals", c, "graders")).map((f) => read(join(PLUGIN, "evals", c, "graders", f))).join("\n");
    assert.match(g, /max: 0/);
    assert.match(g, /arm: both/);
  }
});

// One checklist, referenced from the others. The three old copies must not come back.
test("the control checklist lives in one file and the others point to it", () => {
  const sk = join(PLUGIN, "skills");
  assert.ok(existsSync(join(sk, "security-audit", "checklist.md")));
  const refs = ["security-architect/challenge.md", "security-architect/diff-review.md", "security-audit/phases.md", "security-architect/SKILL.md"];
  for (const f of refs) assert.match(read(join(sk, f)), /checklist\.md/, `${f} does not reference checklist.md`);
  for (const f of ["security-architect/challenge.md", "security-architect/diff-review.md"]) {
    const t = read(join(sk, f));
    assert.doesNotMatch(t, /Crypto misuse|Race conditions on balance|Password reset and magic-link flows|Webhook signature verification and replay protection/, `${f} still carries a copy of the checklist`);
  }
  assert.doesNotMatch(read(join(sk, "security-audit", "phases.md")), /\*\*A02 Cryptographic failures\.\*\*/);
  for (const a of ["agents/security-architect.md", ".codex-plugin/agents/security-architect.toml"]) {
    const t = read(join(PLUGIN, a));
    assert.match(t, /checklist\.md/);
    assert.match(t, /finding-record\.md/);
    assert.doesNotMatch(t, /Check authorization on every object access, tenant isolation/);
  }
});

test("finding record requires the six fields and the three verdict kinds", () => {
  const t = read(join(PLUGIN, "skills", "security-audit", "finding-record.md"));
  for (const f of ["Asset", "Risk", "Evidence", "Confidence", "Mitigation", "Verification"]) assert.match(t, new RegExp(`\\| ${f} \\|`));
  for (const v of ["`finding`", "`accepted`", "`false-positive`", "`unverified`"]) assert.ok(t.includes(v), v);
  assert.match(t, /## Security challenge/);
  assert.match(t, /blocking: <n>  should-fix: <n>  notes: <n>/);
});

test("the legal, audit and architect boundaries are written down", () => {
  const arch = read(join(PLUGIN, "skills", "security-architect", "SKILL.md"));
  const audit = read(join(PLUGIN, "skills", "security-audit", "SKILL.md"));
  for (const t of [arch, audit]) assert.match(t, /pro-legal/);
  assert.match(arch, /security-audit/);
  assert.match(audit, /security-architect/);
  assert.match(arch, /\/pro-legal:legal-review/);
});

test("slash commands written in the plugin use the full namespace", () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "evals" ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  for (const f of walk(PLUGIN).filter((x) => /\.(md|toml)$/.test(x))) {
    const t = read(f);
    for (const m of t.matchAll(/(?<![\w:\/.-])\/(security-audit|threat-model|legal-review)\b/g)) assert.fail(`${f}: bare command ${m[0]}`);
  }
});
