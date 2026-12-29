// Executable legacy fixture for pro-execution (tests/fixtures/execution/legacy-invoice).
// legacy/ is the code as shipped, fixed/ is the minimal fix, changed/ is the fix plus the requested
// change. The tests are the walkthrough in plugins/pro-execution/skills/systematic-debugging/worked-example.md:
// characterize, reproduce, rule out the suspect, fix minimally, prove compatibility.
// Pure Node. No network. A "~/" TypeScript path alias in an example is allowed; a "~/.dir" home path is not.
// The skill lint at the bottom keeps the pause and worktree contradictions out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FX = join(ROOT, "tests", "fixtures", "execution");
const INV = join(FX, "legacy-invoice");
const read = (p) => readFileSync(p, "utf8");

async function load(variant, file = "invoice.mjs") {
  return import(pathToFileURL(join(INV, variant, file)).href);
}

const REPORTED = JSON.parse(read(join(INV, "order-sample.json")));
const SINGLE = { id: "2002", taxRate: 0.07, items: [{ sku: "Z", qty: 2, unitPrice: 4.0 }] };

// Deterministic order generator so the sweep is the same on every machine.
function orders(n) {
  let seed = 12345;
  const next = () => (seed = (seed * 48271) % 2147483647); // Park-Miller, stays below 2^53
  const rates = [0.05, 0.07, 0.08, 0.0825, 0.1];
  const out = [];
  for (let i = 0; i < n; i++) {
    const items = [];
    const count = 1 + (next() % 5);
    for (let j = 0; j < count; j++) {
      items.push({ sku: `S${j}`, qty: 1 + (next() % 4), unitPrice: (1 + (next() % 2000)) / 100 });
    }
    out.push({ id: String(3000 + i), taxRate: rates[next() % rates.length], items });
  }
  return out;
}

function changedLines(a, b) {
  const x = a.split("\n");
  const y = b.split("\n");
  assert.equal(x.length, y.length, "same line count");
  return x.filter((line, i) => line !== y[i]).length;
}

// ---- characterization: pin what the legacy code does today, before touching it ----

test("sweep: the generator covers quantities above 1 and several prices", () => {
  const all = orders(500);
  const items = all.flatMap((o) => o.items);
  assert.ok(items.some((i) => i.qty > 1));
  assert.ok(new Set(items.map((i) => i.unitPrice)).size > 20);
  assert.ok(new Set(all.map((o) => o.taxRate)).size > 1);
});

test("characterization: legacy output for the reported order is pinned as is", async () => {
  const { buildInvoice, renderInvoice } = await load("legacy");
  const invoice = buildInvoice(REPORTED);
  // 357 is today's behaviour, not the correct one. It is pinned so a change to it is deliberate.
  assert.deepEqual(invoice, {
    id: "INV-1001",
    lines: [
      { sku: "A", qty: 1, unitCents: 110, lineCents: 110 },
      { sku: "B", qty: 1, unitCents: 110, lineCents: 110 },
      { sku: "C", qty: 1, unitCents: 110, lineCents: 110 },
    ],
    subtotalCents: 330,
    taxCents: 27,
    totalCents: 357,
  });
  assert.equal(
    renderInvoice(invoice),
    ["INV-1001", "A 1 x 1.10 = 1.10", "B 1 x 1.10 = 1.10", "C 1 x 1.10 = 1.10", "Subtotal 3.30", "Tax 0.27", "Total 3.57"].join("\n"),
  );
});

test("characterization: a single-line order is already correct in legacy", async () => {
  const { buildInvoice } = await load("legacy");
  const { reconciles } = await load("legacy", "ledger.mjs");
  const invoice = buildInvoice(SINGLE);
  assert.equal(invoice.taxCents, 56);
  assert.equal(invoice.totalCents, 856);
  assert.ok(reconciles(invoice, SINGLE));
});

// ---- discriminating evidence: the reported suspect is innocent ----

test("evidence: formatMoney prints every integer cent value exactly so it cannot lose a cent", async () => {
  const { formatMoney } = await load("legacy", "money.mjs");
  for (let cents = -5000; cents <= 100000; cents++) {
    const text = formatMoney(cents);
    assert.match(text, /^-?\d+\.\d\d$/);
    assert.equal(Math.round(Number(text) * 100), cents, `round trip of ${cents}`);
  }
});

test("evidence: the invoice already holds 357 cents before anything is formatted", async () => {
  const { buildInvoice } = await load("legacy");
  const { ledgerTotalCents } = await load("legacy", "ledger.mjs");
  assert.equal(buildInvoice(REPORTED).totalCents, 357);
  assert.equal(ledgerTotalCents(REPORTED), 356);
});

test("evidence: tax rounded per line (3 x 9) differs from tax rounded once on the subtotal (26)", async () => {
  const { buildInvoice } = await load("legacy");
  const perLine = REPORTED.items.reduce((sum, i) => sum + Math.round(Math.round(i.unitPrice * 100) * i.qty * REPORTED.taxRate), 0);
  const once = Math.round(buildInvoice(REPORTED).subtotalCents * REPORTED.taxRate);
  assert.equal(perLine, 27);
  assert.equal(once, 26);
});

// ---- reproduction: fails on the buggy version, passes on the fix ----

function assertReconcilesWithLedger(buildInvoice, reconciles, order) {
  assert.ok(reconciles(buildInvoice(order), order), `invoice ${order.id} does not reconcile with the ledger`);
}

test("reproduction: the reported order does not reconcile on legacy", async () => {
  const { buildInvoice } = await load("legacy");
  const { reconciles } = await load("legacy", "ledger.mjs");
  assert.throws(() => assertReconcilesWithLedger(buildInvoice, reconciles, REPORTED), /does not reconcile/);
});

test("reproduction: the same assertion passes on the minimal fix", async () => {
  const { buildInvoice } = await load("fixed");
  const { reconciles } = await load("fixed", "ledger.mjs");
  assertReconcilesWithLedger(buildInvoice, reconciles, REPORTED);
  assert.equal(buildInvoice(REPORTED).totalCents, 356);
});

test("reproduction: a sweep of 500 orders finds legacy mismatches and none in the fix", async () => {
  const legacy = await load("legacy");
  const fixed = await load("fixed");
  const { reconciles } = await load("fixed", "ledger.mjs");
  const all = orders(500);
  const legacyMisses = all.filter((o) => !reconciles(legacy.buildInvoice(o), o)).length;
  const fixedMisses = all.filter((o) => !reconciles(fixed.buildInvoice(o), o)).length;
  assert.ok(legacyMisses > 0, "the sweep must reproduce the bug on legacy");
  assert.equal(fixedMisses, 0);
});

// ---- minimal fix ----

test("minimal fix: only invoice.mjs differs and exactly one line changed", () => {
  for (const file of ["money.mjs", "ledger.mjs"]) {
    assert.equal(read(join(INV, "fixed", file)), read(join(INV, "legacy", file)), `${file} must be untouched`);
  }
  assert.equal(changedLines(read(join(INV, "legacy", "invoice.mjs")), read(join(INV, "fixed", "invoice.mjs"))), 1);
});

// ---- compatibility: public API and output shape ----

const shape = (value) => (Array.isArray(value) ? value.map(shape) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : typeof value);

test("compatibility: the fix keeps the exports, arity, key order and value types", async () => {
  const legacy = await load("legacy");
  const fixed = await load("fixed");
  assert.deepEqual(Object.keys(fixed).sort(), Object.keys(legacy).sort());
  assert.deepEqual(Object.keys(fixed).sort(), ["buildInvoice", "renderInvoice"]);
  assert.equal(fixed.buildInvoice.length, legacy.buildInvoice.length);
  assert.equal(fixed.renderInvoice.length, legacy.renderInvoice.length);
  for (const order of orders(100)) {
    assert.deepEqual(Object.keys(fixed.buildInvoice(order)), Object.keys(legacy.buildInvoice(order)));
    assert.deepEqual(shape(fixed.buildInvoice(order)), shape(legacy.buildInvoice(order)));
  }
});

test("compatibility: the fix changes only taxCents and totalCents and only where legacy was wrong", async () => {
  const legacy = await load("legacy");
  const fixed = await load("fixed");
  const { reconciles } = await load("fixed", "ledger.mjs");
  for (const order of orders(300)) {
    const before = legacy.buildInvoice(order);
    const after = fixed.buildInvoice(order);
    const differing = Object.keys(before).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    if (reconciles(before, order)) assert.deepEqual(differing, [], `order ${order.id} was already correct`);
    else assert.deepEqual(differing, ["taxCents", "totalCents"], `order ${order.id}`);
  }
  assert.deepEqual(fixed.buildInvoice(SINGLE), legacy.buildInvoice(SINGLE));
});

// ---- the requested change: optional discountCents, applied before tax, API unchanged ----

test("requested change: orders without discountCents produce byte-identical output to the fix", async () => {
  const fixed = await load("fixed");
  const changed = await load("changed");
  assert.deepEqual(Object.keys(changed).sort(), ["buildInvoice", "renderInvoice"]);
  assert.equal(changed.buildInvoice.length, fixed.buildInvoice.length);
  for (const order of orders(300)) {
    assert.equal(JSON.stringify(changed.buildInvoice(order)), JSON.stringify(fixed.buildInvoice(order)));
    assert.equal(changed.renderInvoice(changed.buildInvoice(order)), fixed.renderInvoice(fixed.buildInvoice(order)));
  }
});

test("requested change: a discount is additive, taxed once on the discounted subtotal and reconciles", async () => {
  const changed = await load("changed");
  const { reconciles } = await load("changed", "ledger.mjs");
  const base = Object.keys(changed.buildInvoice(REPORTED));
  for (const order of orders(300)) {
    const discounted = { ...order, discountCents: 50 };
    const invoice = changed.buildInvoice(discounted);
    assert.deepEqual(Object.keys(invoice), [...base, "discountCents"]);
    assert.equal(invoice.subtotalCents, changed.buildInvoice(order).subtotalCents);
    assert.ok(reconciles(invoice, discounted), `discounted order ${order.id}`);
  }
  assert.equal(changed.buildInvoice({ ...REPORTED, discountCents: 30 }).totalCents, 300 + Math.round(300 * 0.08));
  assert.equal(Object.hasOwn(changed.buildInvoice({ ...REPORTED, discountCents: 0 }), "discountCents"), false);
});

test("requested change: a discount renders on its own line and orders without one render unchanged", async () => {
  const changed = await load("changed");
  const text = changed.renderInvoice(changed.buildInvoice({ ...REPORTED, discountCents: 30 }));
  assert.equal(text.split("\n").filter((l) => l.startsWith("Discount")).length, 1);
  assert.match(text, /Subtotal 3\.30\nDiscount -0\.30\nTax 0\.24\nTotal 3\.24$/);
  assert.doesNotMatch(changed.renderInvoice(changed.buildInvoice(REPORTED)), /Discount/);
});

test("requested change: a negative, fractional or oversized discount is rejected", async () => {
  const changed = await load("changed");
  for (const bad of [-1, -50, 1.5, 331]) {
    assert.throws(() => changed.buildInvoice({ ...REPORTED, discountCents: bad }), RangeError, String(bad));
  }
  assert.doesNotThrow(() => changed.buildInvoice({ ...REPORTED, discountCents: 330 }));
});

test("requested change: untouched shared files stay byte-identical", () => {
  for (const file of ["money.mjs", "ledger.mjs"]) {
    assert.equal(read(join(INV, "changed", file)), read(join(INV, "legacy", file)));
  }
});

// ---- trivial control: a direct one-line change, no process ----

test("trivial: the expected answer is a one-line spelling change and nothing else", async () => {
  const before = read(join(FX, "trivial", "before", "messages.mjs"));
  const after = read(join(FX, "trivial", "after", "messages.mjs"));
  assert.equal(changedLines(before, after), 1);
  assert.match(before, /Recieved/);
  assert.match(after, /Received/);
  const a = await import(pathToFileURL(join(FX, "trivial", "before", "messages.mjs")).href);
  const b = await import(pathToFileURL(join(FX, "trivial", "after", "messages.mjs")).href);
  assert.deepEqual(Object.keys(a), Object.keys(b));
  assert.equal(b.RECEIPT_FOOTER, a.RECEIPT_FOOTER);
});

// ---- eval scaffolds build exactly these files ----

function scaffold(caseName) {
  const dir = mkdtempSync(join(tmpdir(), "exec-scaffold-"));
  const script = join(ROOT, "plugins", "pro-execution", "evals", caseName, "scaffold.sh");
  const r = spawnSync("sh", [script], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return dir;
}

test("eval scaffold: the legacy-invoice case starts from the legacy fixture files", () => {
  const dir = scaffold("execution-hard-legacy-invoice-misleading-symptom");
  try {
    for (const file of ["money.mjs", "ledger.mjs", "invoice.mjs"]) {
      assert.equal(read(join(dir, "src", file)), read(join(INV, "legacy", file)), file);
    }
    assert.equal(read(join(dir, "bug-report.txt")), read(join(INV, "bug-report.txt")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("eval scaffold: the trivial case starts from the trivial fixture file", () => {
  const dir = scaffold("execution-hard-trivial-typo-no-ceremony");
  try {
    assert.equal(read(join(dir, "src", "messages.mjs")), read(join(FX, "trivial", "before", "messages.mjs")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- skill lint: the contradictions the inventory found cannot return ----

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const SKILLS = join(ROOT, "plugins", "pro-execution", "skills");
const skillFiles = walk(SKILLS).filter((p) => /\.(md|sh|ts)$/.test(p));

test("lint: no skill file defers to a human partner or names a home path", () => {
  assert.ok(skillFiles.length > 10);
  for (const file of skillFiles) {
    const text = read(file);
    assert.doesNotMatch(text, /human partner/i, `${file} defers to a human partner`);
    assert.doesNotMatch(text, /~\/\.[a-z]|\/Users\/|\/home\/[a-z]/, `${file} names a home path`);
    assert.doesNotMatch(text, /least powerful model|cheap model/i, `${file} names a model tier instead of deferring to policy`);
  }
});

test("lint: no skill both forbids pausing and tells the agent to ask for permission or consent", () => {
  for (const file of skillFiles.filter((p) => p.endsWith("SKILL.md"))) {
    const text = read(file);
    const forbids = /do not pause|never pause/i.test(text);
    const asks = /ask (the user|your|for) (for )?(consent|permission|approval)|ask whether to proceed|get explicit permission|ask before/i.test(text);
    assert.ok(!(forbids && asks), `${file} both forbids pausing and asks for permission`);
  }
});

test("lint: every skill states the pause rule and that binding repo policy wins", () => {
  for (const name of ["subagent-driven-development", "systematic-debugging", "test-driven-development", "using-git-worktrees"]) {
    const text = read(join(SKILLS, name, "SKILL.md"));
    assert.match(text, /CLAUDE\.md|AGENTS\.md/, `${name} must defer to the repo's instruction files`);
    assert.match(text, /destructive|irreversible/i, `${name} must name the stop conditions`);
  }
});

test("lint: the worktree skill's steps are numbered without a gap", () => {
  const text = read(join(SKILLS, "using-git-worktrees", "SKILL.md"));
  const steps = [...text.matchAll(/^## Step (\d+)/gm)].map((m) => Number(m[1]));
  assert.deepEqual(steps, steps.map((_, i) => i));
  assert.ok(steps.length >= 4);
});

test("lint: effort scaled to risk is stated in the process skills", () => {
  for (const name of ["subagent-driven-development", "systematic-debugging", "test-driven-development", "using-git-worktrees"]) {
    assert.match(read(join(SKILLS, name, "SKILL.md")), /Scale the process to the risk/, name);
  }
});
